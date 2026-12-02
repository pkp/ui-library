/**
 * The citation formatter: what turns the citations of a document into their
 * text and into the reference list, in a CSL citation style.
 *
 * It always looks at the whole document, because one citation can change
 * others (numbers shift, "2006a" appears, an author needs initials):
 *
 * - `labels(citations)`: the text of every citation. `citations` holds, for
 *   each citation in document order, the ids of the references it cites.
 * - `bibliography(citations)`: the cited references in the order the style
 *   lists them, as `{id, html, label, isUnstructured}`. `html` is the
 *   formatted entry, or null when the reference is shown as it was entered;
 *   `label` is the number a numbered style gives such a reference, or null.
 *   References the style does not list come last, as entered.
 *   The same array comes back while the citations stay the same.
 *
 * The work is done by citeproc-js (`CSL`). Nothing here touches the editor.
 */
import {citationToCslItem} from './citationCslMapping.js';

/** Shown for a citation of a reference that no longer exists. */
const UNKNOWN_REFERENCE = '[?]';

/** Locales of the application that name a script where CSL names a region. */
const CSL_LOCALE_OF = {'zh-hans': 'zh-CN', 'zh-hant': 'zh-TW'};

/**
 * The CSL locale for a locale of the application such as `fr_CA`, `id` or
 * `sr_Latn`: the name of one of the CSL locale files. A language that has
 * none is returned as it is (`ka`): the processor then uses the English
 * terms, and still knows that the article is not in English, whose rules
 * for capital letters in titles it would apply otherwise.
 *
 * @param {object} index The CSL locale repository's locales.json: its
 *   locales under `language-names`, and the main locale of each language
 *   under `primary-dialects`.
 */
export function resolveCslLocale(locale, index) {
	const names = Object.keys(index['language-names']);
	const tag = (locale ?? '').replace(/_/g, '-').toLowerCase();
	const language = languageOf(tag);
	return (
		findName(names, CSL_LOCALE_OF[tag] ?? tag) ??
		// "sr-latn" is "sr-Latn-RS"
		(tag.includes('-')
			? names.find((name) => name.toLowerCase().startsWith(`${tag}-`))
			: undefined) ??
		index['primary-dialects'][language] ??
		(language || 'en-US')
	);
}

/**
 * The CSL locales to load for a style in a language: what the processor
 * will ask for, as far as there is a file for it.
 *
 * @param {object} CSL The processor.
 * @param {string} style The CSL style as XML.
 * @param {string} lang A CSL locale, from `resolveCslLocale`.
 * @param {object} index The CSL locale repository's locales.json.
 */
export function neededCslLocales(CSL, style, lang, index) {
	const names = Object.keys(index['language-names']);
	return [
		...new Set(
			CSL.getLocaleNames(style, lang)
				.map((name) => localeFor(name, lang, names))
				.filter(Boolean),
		),
	];
}

/**
 * The locale to give the processor when it asks for `name`, or null. Its
 * list of locales is older than the locale files: for the article's
 * language it can ask for a regional locale that no longer exists
 * ("sr-RS"), or for a name cut short ("sr-Latn"), and stops working when it
 * gets nothing. Those get the article's locale.
 */
function localeFor(name, lang, names) {
	return (
		findName(names, name) ??
		(languageOf(name) === languageOf(lang) ? findName(names, lang) : null) ??
		null
	);
}

/** Locale names are compared without regard to case ("sr-LATN"). */
function findName(names, wanted) {
	return names.find((name) => name.toLowerCase() === wanted.toLowerCase());
}

/** The language of `fr-CA`, and of the older `ca@valencia`. */
function languageOf(tag) {
	return tag.split(/[-@]/)[0].toLowerCase();
}

/**
 * A formatter for one CSL style, backed by the citation processor.
 *
 * A reference without structured data cannot be formatted by a style. It is
 * still given to the processor, with its raw text as the title, so that it
 * is numbered and sorted among the others; its citation shows the start of
 * that text, and the reference list shows it as it was entered.
 *
 * @param {object} options
 * @param {object} options.CSL The processor, citeproc-js.
 * @param {string} options.style The CSL style as XML.
 * @param {string} options.lang The CSL locale of the article's language,
 *   from `resolveCslLocale`.
 * @param {Map<string, string>} options.locales The CSL locales that
 *   `neededCslLocales` names, as XML by name.
 * @param {object[]} options.references The publication's citations, with
 *   `id` as a string and `rawReference`.
 */
export function createCslFormatter({CSL, style, lang, locales, references}) {
	const itemById = new Map();
	const unstructuredIds = new Set();
	for (const reference of references) {
		const item = citationToCslItem(reference);
		if (item.title || item.author) {
			itemById.set(item.id, item);
			continue;
		}
		unstructuredIds.add(item.id);
		const rawText = reference.rawReference ?? '';
		itemById.set(item.id, {
			...item,
			title: rawText,
			'title-short': startOf(rawText),
		});
	}
	const localeNames = [...locales.keys()];
	const engine = new CSL.Engine(
		{
			retrieveLocale: (name) =>
				locales.get(localeFor(name, lang, localeNames)) ?? false,
			retrieveItem: (id) => itemById.get(id),
		},
		style,
		lang,
	);

	/** The processor's work is repeated only when the citations changed. */
	let labelledKey = null;
	let labelled = [];
	/** The reference list of `listedKey`, the citations it was made for. */
	let listedKey = null;
	let listed = [];

	function labels(citations) {
		const key = JSON.stringify(citations);
		if (key === labelledKey) return labelled;

		// The processor refuses references it was not given, so those are
		// left out of what it formats and marked afterwards.
		const cited = citations.map((ids) => [
			...new Set(ids.filter((id) => itemById.has(id))),
		]);
		// Formats the whole document anew: `[id, note number, text]` for
		// each citation, in the order given. As plain text, which is how a
		// citation is stored in the document.
		const formatted = engine.rebuildProcessorState(
			cited
				.map((ids, index) => ({
					citationID: `citation-${index}`,
					citationItems: ids.map((id) => ({id})),
					properties: {noteIndex: 0},
				}))
				.filter((citation) => citation.citationItems.length),
			'text',
		);
		let next = 0;
		labelled = citations.map((ids, index) => {
			const text = cited[index].length ? formatted[next++][2].trim() : '';
			const hasUnknown = ids.some((id) => !itemById.has(id));
			if (!hasUnknown && text) return text;
			return [text, UNKNOWN_REFERENCE].filter(Boolean).join(' ');
		});
		labelledKey = key;
		return labelled;
	}

	function bibliography(citations) {
		// Brings the processor's document in line with these citations.
		labels(citations);
		if (labelledKey === listedKey) return listed;
		listedKey = labelledKey;
		// False for a style without a reference list.
		const [params, entries] = engine.makeBibliography() || [{}, []];
		// A reference the style renders nothing for keeps its id but has no
		// entry; it is named in the errors, by its index among the ids.
		const unrendered = new Set(
			(params.bibliography_errors ?? []).map((error) => error.index),
		);
		const entryIds = (params.entry_ids ?? []).filter(
			(ids, index) => !unrendered.has(index),
		);
		const formatted = entries.map((entryHtml, index) => {
			const id = entryIds[index][0];
			return unstructuredIds.has(id)
				? {id, html: null, label: numberOf(entryHtml), isUnstructured: true}
				: {
						id,
						html: entryContent(entryHtml),
						label: null,
						isUnstructured: false,
					};
		});
		// A style can leave a cited reference out of its list (some list only
		// references with a source), and a style without a list leaves out all
		// of them. They follow as entered.
		const listedIds = new Set(formatted.map((entry) => entry.id));
		const leftOut = [...new Set(citations.flat())].filter(
			(id) => itemById.has(id) && !listedIds.has(id),
		);
		listed = [
			...formatted,
			...leftOut.map((id) => ({
				id,
				html: null,
				label: null,
				isUnstructured: unstructuredIds.has(id),
			})),
		];
		return listed;
	}

	return {labels, bibliography};
}

/** The first words of a raw reference, to stand in for it in a citation. */
function startOf(rawText) {
	const words = rawText.trim().split(/\s+/);
	return words.length > 3 ? `${words.slice(0, 3).join(' ')}…` : rawText.trim();
}

/** A bibliography entry without the processor's wrapper element. */
function entryContent(entryHtml) {
	const match = /^\s*<div class="csl-entry">([\s\S]*)<\/div>\s*$/.exec(
		entryHtml,
	);
	return (match ? match[1] : entryHtml).trim();
}

/**
 * The number a numbered style puts in front of an entry ("[3]", "3."), or
 * null when the style has none.
 */
function numberOf(entryHtml) {
	const match = /<div class="csl-left-margin">([\s\S]*?)<\/div>/.exec(
		entryHtml,
	);
	return match?.[1].replace(/<[^>]+>/g, '').trim() || null;
}
