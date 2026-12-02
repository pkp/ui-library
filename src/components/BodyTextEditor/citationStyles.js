/**
 * The citation styles the body-text editor offers.
 */

/**
 * CSL styles, by the name they have in the CSL style repository, which is
 * also the name of their file in ./csl/styles (see the README there for
 * adding one). The Citation Style Language plugin knows the Vancouver style
 * under its former name, `vancouver`; the repository renamed it.
 * Left out of what the plugin offers: the styles that print a citation as a
 * superscript number (ACS, AMA) and the notes style (Turabian), as the editor
 * stores a citation as plain text and does not place citations in notes.
 */
export const CITATION_STYLES = [
	{id: 'ieee', label: 'IEEE'},
	{id: 'nlm-citation-sequence', label: 'Vancouver (NLM)'},
	{id: 'acm-sig-proceedings', label: 'ACM SIG Proceedings'},
	{id: 'apa', label: 'APA (7th edition)'},
	{id: 'chicago-author-date', label: 'Chicago (author-date)'},
	{id: 'harvard-cite-them-right', label: 'Harvard (Cite Them Right)'},
	{id: 'modern-language-association', label: 'MLA (9th edition)'},
	{id: 'associacao-brasileira-de-normas-tecnicas', label: 'ABNT'},
];

/**
 * The style of a document that has none chosen: numbered citations, `[1]`,
 * in order of first citation. It also formats references that have no
 * structured data, which the author-date styles cannot.
 */
export const DEFAULT_STYLE = 'ieee';

export function isCitationStyle(styleId) {
	return CITATION_STYLES.some((style) => style.id === styleId);
}
