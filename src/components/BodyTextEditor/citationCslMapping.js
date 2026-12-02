/**
 * Turns a structured citation from the citations API into a CSL-JSON item,
 * the input a citation style processor (citeproc) formats.
 *
 * It maps only what OJS stores. A citation that has no title and no authors
 * still gives an item, but there is nothing in it to format: show its
 * `rawCitation` instead.
 *
 * Not set here: the language. Pass the article's language to the processor
 * as its locale; that is what styles use for their wording.
 */

/**
 * CSL type by the citation's `type`. The first group is the list OJS offers
 * (Crossref's types). The second holds the values the metadata lookup stores
 * in practice, which come from OpenAlex and are outside that list.
 */
const CSL_TYPE_BY_TYPE = {
	'journal-article': 'article-journal',
	editorial: 'article-journal',
	erratum: 'article-journal',
	letter: 'article-journal',
	retraction: 'article-journal',
	// A review article. A review of another work is `peer-review` or `book-review`.
	review: 'article-journal',
	book: 'book',
	monograph: 'book',
	'edited-book': 'book',
	'reference-book': 'book',
	'book-set': 'book',
	'book-series': 'book',
	proceedings: 'book',
	'proceedings-series': 'book',
	'book-chapter': 'chapter',
	'book-section': 'chapter',
	'book-part': 'chapter',
	'book-track': 'chapter',
	'proceedings-article': 'paper-conference',
	'reference-entry': 'entry-encyclopedia',
	dissertation: 'thesis',
	dataset: 'dataset',
	database: 'dataset',
	report: 'report',
	'report-component': 'report',
	'report-series': 'report',
	standard: 'standard',
	preprint: 'article',
	'posted-content': 'article',
	'peer-review': 'review',
	journal: 'periodical',
	'journal-issue': 'periodical',
	'journal-volume': 'periodical',
	libguides: 'webpage',
	component: 'document',
	grant: 'document',
	paratext: 'document',
	'supplementary-materials': 'document',
	other: 'document',

	'conference-paper': 'paper-conference',
	'conference-abstract': 'paper-conference',
	'book-review': 'review-book',
	software: 'software',
	'data-paper': 'article-journal',
	'software-paper': 'article-journal',
	'study-registration': 'document',
};

/** CSL type by `sourceType`, for a citation whose `type` is empty or unknown. */
const CSL_TYPE_BY_SOURCE_TYPE = {
	journal: 'article-journal',
	conference: 'paper-conference',
	'book series': 'book',
	'ebook platform': 'book',
	repository: 'article',
};

/** CSL types that are part of a larger work, which styles print as the container. */
const TYPES_WITH_CONTAINER = new Set([
	'article-journal',
	'chapter',
	'paper-conference',
	'entry-encyclopedia',
	'review',
	'review-book',
	'periodical',
]);

/** Particles the lookup leaves at the end of a given name: "Laurens van der". */
const TRAILING_PARTICLES =
	/^(.+?)\s+((?:(?:van|von|der|den|de|del|della|di|da|dos|das|du|la|le|ten|ter|zu|zur|af|av|bin|ibn|al)(?:\s+|$))+)$/u;

const ENTITIES = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&apos;': "'",
	'&#39;': "'",
	'&#039;': "'",
};

/** A trimmed string with the HTML entities found in looked-up data decoded, or `undefined` when empty. */
function text(value) {
	if (typeof value !== 'string') return undefined;
	const trimmed = value
		.replace(/&(?:amp|lt|gt|quot|apos|#0?39);/g, (entity) => ENTITIES[entity])
		.trim();
	return trimmed === '' ? undefined : trimmed;
}

function cslType(citation) {
	const type =
		CSL_TYPE_BY_TYPE[citation.type] ??
		CSL_TYPE_BY_SOURCE_TYPE[citation.sourceType] ??
		'document';
	// A paper in a book series (Lecture Notes in…) is cited as a chapter.
	if (type === 'paper-conference' && citation.sourceType === 'book series') {
		return 'chapter';
	}
	return type;
}

function cslName(author) {
	const family = text(author?.familyName);
	const given = text(author?.givenName);
	if (family && given) {
		const particles = TRAILING_PARTICLES.exec(given);
		if (particles) {
			return {
				family,
				given: particles[1],
				'non-dropping-particle': particles[2].trim(),
			};
		}
		return {family, given};
	}
	// An organisation or a single name is stored in one of the two fields.
	const single = family ?? given;
	return single ? {literal: single} : null;
}

/**
 * `date` is always a full day, and the lookup writes 1 January when it only
 * knows the year, so that day is taken as "year only".
 */
function cslDate(date) {
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
	if (!match) return undefined;
	const [year, month, day] = match.slice(1).map(Number);
	const parts = month === 1 && day === 1 ? [year] : [year, month, day];
	return {'date-parts': [parts]};
}

function cslPage(firstPage, lastPage) {
	const first = text(firstPage);
	const last = text(lastPage);
	// An article number comes as the same value in both.
	if (first && last && first !== last) return `${first}-${last}`;
	return first ?? last;
}

/** Where `sourceName` and `sourceHost` go depends on what the source is. */
function cslSource(citation, type) {
	const name = text(citation.sourceName);
	const host = text(citation.sourceHost);
	const hasContainer = TYPES_WITH_CONTAINER.has(type);

	switch (citation.sourceType) {
		case 'repository':
			// Styles print the repository (arXiv, Zenodo) as the publisher.
			return {publisher: name ?? host};
		case 'ebook platform':
			// The platform's name is not part of a reference.
			return {publisher: host};
		case 'book series':
			// The book's own title is not stored, so for a chapter the series is
			// the closest container there is.
			return {
				[hasContainer ? 'container-title' : 'collection-title']: name,
				publisher: host,
			};
		default:
			return {
				'container-title':
					hasContainer ||
					citation.sourceType === 'journal' ||
					citation.sourceType === 'conference'
						? name
						: undefined,
				publisher: type === 'article-journal' ? undefined : host,
			};
	}
}

/** The citation's own URL, or one made from its handle or arXiv id when it has no DOI. */
function cslUrl(citation) {
	const url = text(citation.url);
	if (url || text(citation.doi)) return url;
	const handle = text(citation.handle);
	if (handle) return `https://hdl.handle.net/${handle}`;
	const arxiv = text(citation.arxiv);
	return arxiv ? `https://arxiv.org/abs/${arxiv}` : undefined;
}

/**
 * @param {Object} citation A citation as the citations API returns it.
 * @returns {Object} A CSL-JSON item; its `id` is the citation id as a string,
 *   the same id a citation in the body text refers to.
 */
export function citationToCslItem(citation) {
	const type = cslType(citation);
	const authors = (Array.isArray(citation.authors) ? citation.authors : [])
		.map(cslName)
		.filter(Boolean);
	const hasIssn = type === 'article-journal' || type === 'periodical';

	const item = {
		id: String(citation.id),
		type,
		title: text(citation.title),
		author: authors.length ? authors : undefined,
		issued: cslDate(citation.date),
		...cslSource(citation, type),
		volume: text(citation.volume),
		issue: text(citation.issue),
		page: cslPage(citation.firstPage, citation.lastPage),
		ISSN: hasIssn ? text(citation.sourceIssn) : undefined,
		DOI: text(citation.doi),
		URL: cslUrl(citation),
	};
	// A journal cited as a whole has its name as the title.
	if (type === 'periodical' && !item.title) {
		item.title = item['container-title'];
		delete item['container-title'];
	}
	return Object.fromEntries(
		Object.entries(item).filter(([, value]) => value !== undefined),
	);
}
