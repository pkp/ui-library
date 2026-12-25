import {describe, it, expect} from 'vitest';
import {EditorState, NodeSelection, TextSelection} from 'prosemirror-state';
import {manuscript as schema} from '@sciflow/pandoc-ast';
import {
	getCitationStyleOptions,
	getCitationStyleToSave,
	getInitialCitationStyle,
} from './citationStyles.js';
import {
	createCitationStyleFeature,
	decodeReferenceIds,
	getDocumentCitationOrder,
	getSelectedCitation,
} from './useCitationStyle.js';

const source = (...ids) => encodeURI(JSON.stringify(ids.map((id) => ({id}))));

describe('citation style fallback', () => {
	it('uses IEEE without saving it when no enabled style is supported', () => {
		const style = getInitialCitationStyle([], null);
		expect(style).toBe('ieee');
		expect(getCitationStyleOptions([], style, 'IEEE (fallback)')).toEqual([
			{value: 'ieee', label: 'IEEE (fallback)', disabled: true},
		]);
		expect(getCitationStyleToSave([], style, null)).toBeUndefined();
	});

	it('keeps a supported saved style ahead of the fallback', () => {
		expect(getInitialCitationStyle([], 'apa')).toBe('apa');
		expect(getCitationStyleToSave([], 'apa', 'apa')).toBeUndefined();
	});

	it.each(['apa', 'ieee'])('saves %s when the journal enables it', (id) => {
		const enabled = [{id, label: id.toUpperCase()}];
		const style = getInitialCitationStyle(enabled, null);
		expect(style).toBe(id);
		expect(getCitationStyleToSave(enabled, style, null)).toBe(id);
		expect(getCitationStyleToSave(enabled, style, id)).toBeUndefined();
	});
});

it('keeps a saved style visible when the journal no longer offers it', () => {
	const enabled = [{id: 'apa', label: 'Localized APA title'}];
	expect(getCitationStyleOptions(enabled, 'ieee', 'IEEE')).toEqual([
		{value: 'apa', label: 'Localized APA title'},
		{value: 'ieee', label: 'IEEE', disabled: true},
	]);
	expect(getCitationStyleOptions(enabled, 'ieee')).toEqual([
		{value: 'apa', label: 'Localized APA title'},
		{value: 'ieee', label: 'ieee', disabled: true},
	]);
});

const citation = (ids, text, attrs = {}) =>
	schema.nodes.citation.create(
		{source: source(...ids), citationMode: 'generated', ...attrs},
		schema.text(text),
	);

const paragraph = (...content) => schema.nodes.paragraph.create(null, content);

/** A stand-in for a citation style: each reference's number, by first citation. */
const numbered = {
	labels(citations) {
		const order = [...new Set(citations.flat())];
		return citations.map(
			(ids) =>
				`[${[...new Set(ids)]
					.map((id) => order.indexOf(id) + 1)
					.sort((x, y) => x - y)
					.join(', ')}]`,
		);
	},
};

/** An editor state with the feature, as the editor would hold it. */
function createState(...blocks) {
	return EditorState.create({
		doc: schema.nodes.doc.create(null, blocks),
		plugins: createCitationStyleFeature(() => numbered).addPlugins(),
	});
}

function citationsOf(state) {
	const out = [];
	state.doc.descendants((node, pos) => {
		if (node.type.name !== 'citation') return true;
		out.push({text: node.textContent, pos});
		return false;
	});
	return out;
}

const textsOf = (state) => citationsOf(state).map((item) => item.text);

describe('saved citation order', () => {
	it('uses first appearances even when a style sorts the names in a group', () => {
		const doc = createState(
			paragraph(citation(['42', '17'], '(Adams, 2020; Zhang, 2021)')),
			paragraph(
				citation(['42'], '(Zhang, 2021)'),
				citation(['8'], 'see Lee', {citationMode: 'custom'}),
			),
		).doc;
		expect(getDocumentCitationOrder(doc.toJSON())).toEqual(['42', '17', '8']);
	});
});

describe('citation style feature', () => {
	it('gives an inserted citation its number', () => {
		const state = createState(paragraph(schema.text('Text ')));
		const next = state.apply(state.tr.insert(6, citation(['42'], '[42]')));
		expect(textsOf(next)).toEqual(['[1]']);
	});

	it('leaves a document the host put into the editor to relabelDocument', () => {
		const state = createState(paragraph(schema.text('Text ')));
		const next = state.apply(
			state.tr
				.insert(6, citation(['42'], '[42]'))
				.setMeta('sciflow/external-sync', true),
		);
		expect(textsOf(next)).toEqual(['[42]']);
	});

	it('renumbers the rest when a reference is cited earlier', () => {
		const state = createState(
			paragraph(schema.text('Start ')),
			paragraph(citation(['a'], '[1]'), citation(['b'], '[2]')),
		);
		const next = state.apply(state.tr.insert(7, citation(['c'], '[c]')));
		expect(textsOf(next)).toEqual(['[1]', '[2]', '[3]']);
	});

	it('renumbers when a citation is removed', () => {
		const state = createState(
			paragraph(citation(['a'], '[1]'), citation(['b'], '[2]')),
		);
		const [first] = citationsOf(state);
		const next = state.apply(
			state.tr.delete(
				first.pos,
				first.pos + state.doc.nodeAt(first.pos).nodeSize,
			),
		);
		expect(textsOf(next)).toEqual(['[1]']);
	});

	it('appends nothing to an edit that leaves the citation texts as they are', () => {
		const state = createState(
			paragraph(schema.text('Text '), citation(['a'], '[1]')),
		);
		const {transactions} = state.applyTransaction(state.tr.insertText('x', 1));
		expect(transactions).toHaveLength(1);
	});

	it('leaves the text of a custom citation alone', () => {
		const state = createState(
			paragraph(schema.text('Start ')),
			paragraph(
				citation(['a'], 'see Smith', {citationMode: 'custom'}),
				citation(['b'], '[2]'),
			),
		);
		const next = state.apply(state.tr.insert(7, citation(['c'], '[c]')));
		expect(textsOf(next)).toEqual(['[1]', 'see Smith', '[3]']);
	});

	it('leaves a custom citation alone when it gets another reference', () => {
		const state = createState(
			paragraph(
				citation(['a'], '[1]'),
				citation(['b'], 'see Smith', {citationMode: 'custom'}),
			),
		);
		const custom = citationsOf(state)[1];
		const merged = citation(['b', 'c'], 'see Smith; [3]', {
			citationMode: 'custom',
		});
		const next = state.apply(
			state.tr.replaceWith(
				custom.pos,
				custom.pos + state.doc.nodeAt(custom.pos).nodeSize,
				merged,
			),
		);
		expect(textsOf(next)).toEqual(['[1]', 'see Smith; [3]']);
	});

	it('leaves a custom citation alone when it gets a new text', () => {
		const state = createState(
			paragraph(citation(['a'], 'see Smith', {citationMode: 'custom'})),
		);
		const [custom] = citationsOf(state);
		const reworded = citation(['a', 'b'], 'Smith and Jones', {
			citationMode: 'custom',
		});
		const next = state.apply(
			state.tr.replaceWith(
				custom.pos,
				custom.pos + state.doc.nodeAt(custom.pos).nodeSize,
				reworded,
			),
		);
		expect(textsOf(next)).toEqual(['Smith and Jones']);
	});
});

describe('getSelectedCitation', () => {
	const state = createState(
		paragraph(
			schema.text('Text '),
			citation(['a', 'b'], 'see Smith', {citationMode: 'custom'}),
		),
	);
	const [{pos}] = citationsOf(state);

	it('describes the citation that is selected', () => {
		const selected = state.apply(
			state.tr.setSelection(NodeSelection.create(state.doc, pos)),
		);
		expect(getSelectedCitation({state: selected})).toEqual({
			position: pos,
			index: 0,
			isCustom: true,
			text: 'see Smith',
			referenceIds: ['a', 'b'],
		});
	});

	it('finds the citation the cursor is inside', () => {
		const inside = state.apply(
			state.tr.setSelection(TextSelection.create(state.doc, pos + 2)),
		);
		expect(getSelectedCitation({state: inside})?.position).toBe(pos);
	});

	it("counts which of the document's citations it is", () => {
		const twoBlocks = createState(
			paragraph(citation(['a'], '[1]'), citation(['b'], '[2]')),
			paragraph(schema.text('Text '), citation(['c'], '[3]')),
		);
		const third = citationsOf(twoBlocks)[2];
		const selected = twoBlocks.apply(
			twoBlocks.tr.setSelection(NodeSelection.create(twoBlocks.doc, third.pos)),
		);
		expect(getSelectedCitation({state: selected})?.index).toBe(2);
	});

	it('returns null when the selection is not on a citation', () => {
		expect(getSelectedCitation({state})).toBe(null);
		expect(getSelectedCitation(null)).toBe(null);
	});
});

describe('citation style feature with a style formatter', () => {
	/** A stand-in for a citation style: the cited ids, upper-cased. */
	const formatter = {
		labels: (citations) =>
			citations.map((ids) => `(${ids.join('; ').toUpperCase()})`),
	};

	const createStyledState = (getFormatter, ...blocks) =>
		EditorState.create({
			doc: schema.nodes.doc.create(null, blocks),
			plugins: createCitationStyleFeature(getFormatter).addPlugins(),
		});

	it('gives citations the text the formatter has for them', () => {
		const state = createStyledState(
			() => formatter,
			paragraph(schema.text('Text ')),
		);
		const next = state.apply(state.tr.insert(6, citation(['doe'], '[doe]')));
		expect(textsOf(next)).toEqual(['(DOE)']);
	});

	it('uses the formatter that is current at the time of the edit', () => {
		let current = formatter;
		const state = createStyledState(
			() => current,
			paragraph(schema.text('Text '), citation(['doe'], '(DOE)')),
		);
		current = {labels: (citations) => citations.map(() => '[1]')};
		const next = state.apply(state.tr.insertText('More ', 1));
		expect(textsOf(next)).toEqual(['[1]']);
	});

	it('leaves the citations alone while there is no formatter', () => {
		const state = createStyledState(
			() => null,
			paragraph(schema.text('Text '), citation(['doe'], '(Doe, 2020)')),
		);
		const next = state.apply(state.tr.insertText('More ', 1));
		expect(textsOf(next)).toEqual(['(Doe, 2020)']);
	});
});

describe('decodeReferenceIds', () => {
	it('reads the ids of the cited references', () => {
		expect(decodeReferenceIds(source('12', '7'))).toEqual(['12', '7']);
	});

	it('returns ids as strings', () => {
		expect(decodeReferenceIds(encodeURI(JSON.stringify([{id: 12}])))).toEqual([
			'12',
		]);
	});

	it('returns nothing for a missing or unreadable source', () => {
		expect(decodeReferenceIds(null)).toEqual([]);
		expect(decodeReferenceIds('not json')).toEqual([]);
		expect(decodeReferenceIds(encodeURI('{"id":"1"}'))).toEqual([]);
	});
});
