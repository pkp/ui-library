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
	'ieee',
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

export function getCitationStyleOptions(
	availableStyles,
	currentId,
	savedStyleLabel,
) {
	const options = availableStyles.map(({id, label}) => ({value: id, label}));
	if (currentId && !availableStyles.some(({id}) => id === currentId)) {
		options.push({
			value: currentId,
			label: savedStyleLabel ?? currentId,
			disabled: true,
		});
	}
	return options;
}
