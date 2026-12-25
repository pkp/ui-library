/**
 * The citation styles the body-text editor offers.
 */
const DEFAULT_CITATION_STYLE = 'ieee';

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
	DEFAULT_CITATION_STYLE,
	'nlm-citation-sequence',
	'acm-sig-proceedings',
	'apa',
	'chicago-author-date',
	'harvard-cite-them-right',
	'modern-language-association',
	'associacao-brasileira-de-normas-tecnicas',
];

export function isCitationStyle(styleId) {
	return CITATION_STYLES.includes(styleId);
}

/**
 * Choose the citation style in this order:
 *
 * 1. The document's saved style, if the editor supports it.
 * 2. The first journal-enabled style the editor supports.
 * 3. IEEE as a temporary fallback if neither is available.
 *
 * @param {{id: string, label: string}[]} availableStyles Journal styles the editor supports.
 * @param {string|null} savedId Style ID saved with the document, if any.
 * @returns {string} The citation style ID to use.
 */
export function getInitialCitationStyle(availableStyles, savedId) {
	if (isCitationStyle(savedId)) return savedId;
	return availableStyles[0]?.id ?? DEFAULT_CITATION_STYLE;
}

export function getCitationStyleToSave(availableStyles, currentId, savedId) {
	// The server accepts only journal-enabled styles. IEEE may be temporary.
	if (
		currentId !== savedId &&
		availableStyles.some(({id}) => id === currentId)
	) {
		return currentId;
	}
}

export function getCitationStyleOptions(
	availableStyles,
	currentId,
	disabledStyleLabel,
) {
	const options = availableStyles.map(({id, label}) => ({value: id, label}));
	if (currentId && !availableStyles.some(({id}) => id === currentId)) {
		options.push({
			value: currentId,
			label: disabledStyleLabel ?? currentId,
			disabled: true,
		});
	}
	return options;
}
