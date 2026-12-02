import {describe, it, expect} from 'vitest';
import {citationToCslItem} from './citationCslMapping.js';

/** A citation as the API returns it: every field present, empty when unknown. */
const citation = (fields = {}) => ({
	id: 285,
	arxiv: null,
	authors: [],
	date: '',
	doi: null,
	firstPage: null,
	handle: null,
	isStructured: true,
	issue: null,
	lastPage: null,
	openAlex: null,
	rawCitation: 'Raw text',
	sourceHost: null,
	sourceIssn: null,
	sourceName: null,
	sourceType: null,
	title: null,
	type: null,
	url: null,
	urn: null,
	volume: null,
	wikidata: null,
	...fields,
});

const author = (givenName, familyName = '') => ({
	givenName,
	familyName,
	orcid: '',
	openAlex: '',
	wikidata: '',
});

describe('citationToCslItem', () => {
	it('maps a journal article', () => {
		expect(
			citationToCslItem(
				citation({
					type: 'journal-article',
					title: 'Molecular Structure of Nucleic Acids',
					authors: [
						author('James Dewey', 'Watson'),
						author('Francis', 'Crick'),
					],
					date: '1953-04-25',
					volume: '171',
					issue: '4356',
					firstPage: '737',
					lastPage: '738',
					sourceName: 'Nature',
					sourceIssn: '0028-0836',
					sourceHost: 'Nature Portfolio',
					sourceType: 'journal',
					doi: '10.1038/171737a0',
					openAlex: 'https://openalex.org/W2126466006',
				}),
			),
		).toEqual({
			id: '285',
			type: 'article-journal',
			title: 'Molecular Structure of Nucleic Acids',
			author: [
				{family: 'Watson', given: 'James Dewey'},
				{family: 'Crick', given: 'Francis'},
			],
			issued: {'date-parts': [[1953, 4, 25]]},
			'container-title': 'Nature',
			volume: '171',
			issue: '4356',
			page: '737-738',
			ISSN: '0028-0836',
			DOI: '10.1038/171737a0',
		});
	});

	it('gives only id and type for a citation with nothing structured', () => {
		expect(citationToCslItem(citation({isStructured: false}))).toEqual({
			id: '285',
			type: 'document',
		});
	});

	describe('type', () => {
		it.each([
			['journal-article', 'article-journal'],
			['review', 'article-journal'],
			['peer-review', 'review'],
			['monograph', 'book'],
			['book-chapter', 'chapter'],
			['proceedings-article', 'paper-conference'],
			['dissertation', 'thesis'],
			['posted-content', 'article'],
			['other', 'document'],
		])('maps %s to %s', (type, expected) => {
			expect(citationToCslItem(citation({type})).type).toBe(expected);
		});

		it.each([
			['conference-paper', 'paper-conference'],
			['book-review', 'review-book'],
			['software', 'software'],
		])('maps the looked-up value %s to %s', (type, expected) => {
			expect(citationToCslItem(citation({type})).type).toBe(expected);
		});

		it('falls back on the source type, then on document', () => {
			expect(citationToCslItem(citation({sourceType: 'journal'})).type).toBe(
				'article-journal',
			);
			expect(citationToCslItem(citation({type: 'unheard-of'})).type).toBe(
				'document',
			);
		});

		it('treats a conference paper in a book series as a chapter', () => {
			expect(
				citationToCslItem(
					citation({type: 'conference-paper', sourceType: 'book series'}),
				).type,
			).toBe('chapter');
		});
	});

	describe('authors', () => {
		const authorsOf = (...authors) =>
			citationToCslItem(citation({authors})).author;

		it('keeps an organisation or a single name whole', () => {
			expect(
				authorsOf(author('World Health Organization'), author('', 'Plato')),
			).toEqual([{literal: 'World Health Organization'}, {literal: 'Plato'}]);
		});

		it('moves particles left at the end of the given name to the family name', () => {
			expect(authorsOf(author('Laurens J. P. van der', 'Maaten'))).toEqual([
				{
					family: 'Maaten',
					given: 'Laurens J. P.',
					'non-dropping-particle': 'van der',
				},
			]);
		});

		it('leaves a given name that is only a particle word', () => {
			expect(authorsOf(author('Van', 'Nguyen'), author('de', 'Souza'))).toEqual(
				[
					{family: 'Nguyen', given: 'Van'},
					{family: 'Souza', given: 'de'},
				],
			);
		});

		it('skips authors without a name and omits an empty list', () => {
			expect(authorsOf(author(''), author('Ada', 'Lovelace'))).toEqual([
				{family: 'Lovelace', given: 'Ada'},
			]);
			expect(citationToCslItem(citation())).not.toHaveProperty('author');
		});
	});

	describe('date', () => {
		const issuedOf = (date) => citationToCslItem(citation({date})).issued;

		it('keeps a full date', () => {
			expect(issuedOf('2022-09-22')).toEqual({'date-parts': [[2022, 9, 22]]});
		});

		it('takes 1 January as year only', () => {
			expect(issuedOf('1905-01-01')).toEqual({'date-parts': [[1905]]});
		});

		it('omits an empty or malformed date', () => {
			expect(issuedOf('')).toBeUndefined();
			expect(issuedOf('2022')).toBeUndefined();
		});
	});

	describe('pages', () => {
		const pageOf = (firstPage, lastPage) =>
			citationToCslItem(citation({firstPage, lastPage})).page;

		it('joins a range and keeps a single page or article number', () => {
			expect(pageOf('737', '738')).toBe('737-738');
			expect(pageOf('e0274693', 'e0274693')).toBe('e0274693');
			expect(pageOf('12', null)).toBe('12');
			expect(pageOf(null, null)).toBeUndefined();
		});
	});

	describe('source', () => {
		const sourceOf = (fields) => {
			const item = citationToCslItem(
				citation({sourceName: 'Source', sourceHost: 'Host', ...fields}),
			);
			return {
				container: item['container-title'],
				collection: item['collection-title'],
				publisher: item.publisher,
			};
		};

		it('is the container of an article, without a publisher', () => {
			expect(
				sourceOf({type: 'journal-article', sourceType: 'journal'}),
			).toEqual({container: 'Source'});
		});

		it('is the container of a conference paper, with its publisher', () => {
			expect(
				sourceOf({type: 'proceedings-article', sourceType: 'conference'}),
			).toEqual({container: 'Source', publisher: 'Host'});
		});

		it('is the publisher when it is a repository', () => {
			expect(sourceOf({type: 'preprint', sourceType: 'repository'})).toEqual({
				publisher: 'Source',
			});
		});

		it('is left out when it is an e-book platform', () => {
			expect(sourceOf({type: 'book', sourceType: 'ebook platform'})).toEqual({
				publisher: 'Host',
			});
			expect(
				sourceOf({type: 'book-chapter', sourceType: 'ebook platform'}),
			).toEqual({publisher: 'Host'});
		});

		it('is the series of a book and the container of a chapter', () => {
			expect(sourceOf({type: 'book', sourceType: 'book series'})).toEqual({
				collection: 'Source',
				publisher: 'Host',
			});
			expect(
				sourceOf({type: 'book-chapter', sourceType: 'book series'}),
			).toEqual({container: 'Source', publisher: 'Host'});
		});

		it('gives a book without a source type only its publisher', () => {
			expect(sourceOf({type: 'book'})).toEqual({publisher: 'Host'});
		});

		it('becomes the title of a journal cited as a whole', () => {
			const item = citationToCslItem(
				citation({
					type: 'journal',
					sourceName: 'PeerJ',
					sourceIssn: '2167-8359',
				}),
			);
			expect(item).toMatchObject({
				type: 'periodical',
				title: 'PeerJ',
				ISSN: '2167-8359',
			});
			expect(item).not.toHaveProperty('container-title');
		});

		it('keeps the ISSN to journals', () => {
			expect(
				citationToCslItem(citation({type: 'book', sourceIssn: '0302-9743'})),
			).not.toHaveProperty('ISSN');
		});
	});

	describe('links', () => {
		it('prefers the DOI and adds no URL beside it', () => {
			expect(
				citationToCslItem(citation({doi: '10.1/x', handle: '11366/1249'})),
			).toMatchObject({DOI: '10.1/x'});
			expect(
				citationToCslItem(citation({doi: '10.1/x', handle: '11366/1249'})),
			).not.toHaveProperty('URL');
		});

		it('keeps a stored URL', () => {
			expect(
				citationToCslItem(
					citation({doi: '10.1/x', url: 'https://example.org/a'}),
				).URL,
			).toBe('https://example.org/a');
		});

		it('builds a URL from a handle or an arXiv id when there is no DOI', () => {
			expect(citationToCslItem(citation({handle: '11366/1249'})).URL).toBe(
				'https://hdl.handle.net/11366/1249',
			);
			expect(citationToCslItem(citation({arxiv: '1902.02534'})).URL).toBe(
				'https://arxiv.org/abs/1902.02534',
			);
		});
	});

	it('decodes HTML entities and trims', () => {
		expect(
			citationToCslItem(
				citation({
					type: 'proceedings-article',
					title: '  Knowledge Discovery &amp; Data Mining ',
					sourceName: 'Proceedings of KDD &#39;19',
				}),
			),
		).toMatchObject({
			title: 'Knowledge Discovery & Data Mining',
			'container-title': "Proceedings of KDD '19",
		});
	});
});
