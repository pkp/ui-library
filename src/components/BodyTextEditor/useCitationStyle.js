import {ref, shallowRef} from 'vue';
import {Plugin, PluginKey} from 'prosemirror-state';
import {
	createCslFormatter,
	neededCslLocales,
	resolveCslLocale,
} from './citationFormatters.js';
import {isCitationStyle} from './citationStyles.js';
import {walkNodes} from './documentImportUtils.js';
import {
	loadCiteProc,
	loadCslLocaleIndex,
	loadCslLocales,
	loadCslStyle,
} from './citationStyleLoader.js';

/**
 * Citations and the reference list of the body-text editor, in a citation
 * style.
 *
 * The text of every citation is written into the document, so what is saved
 * and exported already carries it; moving or removing a citation updates
 * the others. The text is what the citation style prescribes: a number such
 * as `[1]` in a numbered style, "(Doe, 2020)" in an author-date style.
 *
 * A citation in `custom` mode keeps the text it was given.
 */

/**
 * The citation style of the editor's document: which one it is, and the
 * formatter that applies it.
 *
 * @param {import('vue').Ref} editorRef The `<sciflow-editor>` element.
 * @param {object} options
 * @param {import('vue').Ref<object[]>} options.references The publication's
 *   citations, with `id` as a string and `rawReference`.
 * @param {string} options.locale The article's language, as a locale of the
 *   application, e.g. `fr_CA`.
 */
export function useCitationStyle(editorRef, {references, locale}) {
	/** The ID of the citation style currently used by the editor. */
	const styleId = ref(null);
	/** Set while a style is being loaded. */
	const isLoadingStyle = ref(false);
	/** Set when the last style could not be loaded. */
	const hasStyleError = ref(false);
	/**
	 * The cited references in the order the style lists them:
	 * `{id, html, label, isUnstructured}`.
	 */
	const bibliography = shallowRef([]);

	/**
	 * The formatter of the style in use. It is null until the first style is
	 * loaded, and stays null when that fails: citations are then left as
	 * they are stored.
	 */
	let formatter = null;
	/** What the formatter is built from, to rebuild it. */
	let cslSource = null;

	const getFormatter = () => formatter;

	/**
	 * Switch to a style and bring the document's citations in line with it.
	 * The style is loaded first; when that fails the style in use stays.
	 * Resolves to whether the style is now in use. One switch at a time: the
	 * style select is disabled while a style loads.
	 */
	async function setStyle(newStyleId) {
		if (!isCitationStyle(newStyleId)) return false;
		hasStyleError.value = false;
		isLoadingStyle.value = true;
		try {
			const [CSL, style, localeIndex] = await Promise.all([
				loadCiteProc(),
				loadCslStyle(newStyleId),
				loadCslLocaleIndex(),
			]);
			// The terms of the article's language, and of the style's own
			// when it prescribes one.
			const lang = resolveCslLocale(locale, localeIndex);
			const locales = await loadCslLocales(
				neededCslLocales(CSL, style, lang, localeIndex),
			);
			// Keep the current citation style if applying the new one fails.
			applyFormatter({CSL, style, lang, locales});
			styleId.value = newStyleId;
			return true;
		} catch (error) {
			console.error('[body text] Citation style failed to load', error);
			hasStyleError.value = true;
			return false;
		} finally {
			isLoadingStyle.value = false;
		}
	}

	/**
	 * Take over the style stored with a document, before the document is put
	 * into the editor. When the style cannot be loaded, the select still
	 * shows it, and the citations are left as they are.
	 */
	async function restoreStyle(storedStyleId) {
		if (!(await setStyle(storedStyleId)) && isCitationStyle(storedStyleId)) {
			styleId.value = storedStyleId;
		}
	}

	/** Call when the publication's references changed. */
	function updateReferences() {
		if (cslSource) applyFormatter(cslSource);
	}

	/** Rewrite the citations of the open document and its reference list. */
	function applyFormatter(source) {
		// Generate the bibliography before updating in-text citations so that
		// a formatting error leaves the current citations and bibliography unchanged.
		const next = createCslFormatter({...source, references: references.value});
		const doc = editorRef.value?.document;
		const entries = doc ? next.bibliography(getCitationList(doc)) : [];

		// The editor asks for the active formatter while it applies the edit.
		const previous = formatter;
		const previousEntries = bibliography.value;
		formatter = next;
		try {
			relabelDocument();
		} catch (error) {
			formatter = previous;
			bibliography.value = previousEntries;
			throw error;
		}
		cslSource = source;
		bibliography.value = entries;
	}

	/**
	 * Bring the citations of the open document in line with the style, as an
	 * edit of its own. Call when a document was put into the editor: the
	 * editor applies it without the feature below seeing it as an edit.
	 */
	function relabelDocument() {
		relabelCitations(editorRef.value?.editorView, formatter);
	}

	/**
	 * Call after every document change. The formatter gives the same list
	 * back while the citations stay the same, which leaves the ref as it is.
	 */
	function updateBibliography() {
		const doc = editorRef.value?.document;
		bibliography.value =
			doc && formatter ? formatter.bibliography(getCitationList(doc)) : [];
	}

	/**
	 * What a citation shows when its text is generated, also for one that
	 * has a custom text now. `index` counts the document's citations from 0.
	 */
	function getGeneratedLabel(index) {
		const doc = editorRef.value?.document;
		if (!doc || !formatter) return '';
		return formatter.labels(getCitationList(doc))[index] ?? '';
	}

	return {
		styleId,
		isLoadingStyle,
		hasStyleError,
		bibliography,
		getFormatter,
		setStyle,
		restoreStyle,
		updateReferences,
		updateBibliography,
		relabelDocument,
		getGeneratedLabel,
	};
}

const citationLabelsKey = new PluginKey('ojsCitationStyle');

/**
 * SciFlow's mark of the transaction that applies a document the host set
 * (`EXTERNAL_SYNC_TRANSACTION_META`; the bundle does not export it).
 */
const EXTERNAL_SYNC_META = 'sciflow/external-sync';

/**
 * Editor feature that keeps the text of every generated citation equal to
 * what the style in use gives it. It appends its corrections to the
 * transaction that made them necessary, so the editor applies, renders and
 * undoes both as one edit.
 *
 * @param {() => object|null} getFormatter The formatter of the style in use
 *   at the time of an edit, or null to leave the citations as they are.
 */
export function createCitationStyleFeature(getFormatter) {
	return {
		name: 'ojs-citation-style',
		addPlugins() {
			return [
				new Plugin({
					key: citationLabelsKey,
					appendTransaction(transactions, oldState, newState) {
						// A document the host put into the editor is applied by the
						// editor outside its own dispatch, where a correction would
						// not reach its change event; `relabelDocument` follows it.
						const isEdit = (tr) =>
							tr.docChanged && tr.getMeta(EXTERNAL_SYNC_META) !== true;
						if (!transactions.some(isEdit)) return null;
						return buildLabelTransaction(newState, getFormatter());
					},
				}),
			];
		},
	};
}

/**
 * Bring the citations of the open document in line with a formatter, as its
 * own edit. Used when the style or the references change, or a document was
 * put into the editor, none of which the feature above reacts to. It is not
 * part of the undo history, like the style itself.
 */
function relabelCitations(view, formatter) {
	if (!view) return;
	const tr = buildLabelTransaction(view.state, formatter);
	if (tr) view.dispatch(tr.setMeta('addToHistory', false));
}

/**
 * The transaction that gives every generated citation of `state` the text
 * the formatter has for it, or null when they all have it. The text of a
 * custom citation is the author's own and is left alone.
 */
function buildLabelTransaction(state, formatter) {
	if (!formatter) return null;
	const citations = [];
	state.doc.descendants((node, pos) => {
		if (node.type.name !== 'citation') return true;
		citations.push({node, pos});
		return false;
	});
	if (!citations.length) return null;
	const labels = formatter.labels(
		citations.map(({node}) => decodeReferenceIds(node.attrs.source)),
	);

	const tr = state.tr;
	// Last to first, so earlier positions stay valid.
	for (let i = citations.length - 1; i >= 0; i--) {
		const {node, pos} = citations[i];
		if (
			node.attrs.citationMode === 'custom' ||
			node.textContent === labels[i]
		) {
			continue;
		}
		// The citation's content, inside its opening and closing tokens.
		tr.replaceWith(
			pos + 1,
			pos + node.nodeSize - 1,
			state.schema.text(labels[i]),
		);
	}
	return tr.docChanged ? tr : null;
}

/**
 * The citation the editor's selection is on, as plain data, or null:
 * `{position, index, isCustom, text, referenceIds}`.
 */
export function getSelectedCitation(view) {
	const selection = view?.state.selection;
	if (!selection) return null;
	if (selection.node?.type.name === 'citation') {
		return describeCitation(view.state.doc, selection.node, selection.from);
	}
	// Not selected as a whole: the cursor may still be inside one.
	return getCitationAround(view.state.doc, selection.$from);
}

/** The citation a resolved position is inside of, or null. */
function getCitationAround(doc, $pos) {
	for (let depth = $pos.depth; depth > 0; depth--) {
		const node = $pos.node(depth);
		if (node.type.name === 'citation') {
			return describeCitation(doc, node, $pos.before(depth));
		}
	}
	return null;
}

function describeCitation(doc, node, position) {
	// Which of the document's citations it is, counted from 0.
	let index = 0;
	doc.nodesBetween(0, position, (candidate, pos) => {
		if (candidate.type.name !== 'citation') return true;
		if (pos < position) index++;
		return false;
	});
	return {
		position,
		index,
		isCustom: node.attrs.citationMode === 'custom',
		text: node.textContent,
		referenceIds: decodeReferenceIds(node.attrs.source),
	};
}

/**
 * The citations of a document in document order, each as the reference ids
 * it cites. Custom citations are included: they cite their references too.
 */
export function getCitationList(doc) {
	const list = [];
	doc.descendants((node) => {
		if (node.type.name !== 'citation') return true;
		list.push(decodeReferenceIds(node.attrs.source));
		return false;
	});
	return list;
}

/** Read the first appearance of each reference from the document JSON, ignoring formatted labels. */
export function getDocumentCitationOrder(doc) {
	const ids = new Set();
	walkNodes(doc, (node) => {
		if (node.type !== 'citation') return;
		for (const id of decodeReferenceIds(node.attrs?.source)) ids.add(id);
	});
	return [...ids];
}

/**
 * The reference ids a citation cites, from its `source` attribute: a
 * URI-encoded JSON array of `{id, ...}` items.
 */
export function decodeReferenceIds(source) {
	if (!source) return [];
	try {
		const items = JSON.parse(decodeURIComponent(source));
		if (!Array.isArray(items)) return [];
		return items
			.map((item) => (item?.id == null ? '' : String(item.id).trim()))
			.filter(Boolean);
	} catch {
		return [];
	}
}
