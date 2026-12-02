import BodyTextSelectedCitation from './BodyTextSelectedCitation.vue';

const references = [
	{
		id: '285',
		rawReference:
			'Bornmann, L., Haunschild, R., Boyack, K. W., Marx, W., & Minx, J. C. (2022). How relevant is climate change research for climate change policy? An empirical analysis based on Overton data. PLoS ONE, 17(9), e0274693.',
	},
	{
		id: '286',
		rawReference:
			'Willinsky, J. (2006). The access principle: The case for open access to research and scholarship. MIT Press.',
	},
];

/** The reference list of a numbered style without structured references. */
const entries = [
	{id: '286', html: null, label: '[1]'},
	{id: '285', html: null, label: '[2]'},
];

export default {
	title: 'Components/BodyTextEditor/SelectedCitation',
	component: BodyTextSelectedCitation,
	render: (args) => ({
		components: {BodyTextSelectedCitation},
		setup() {
			return {args};
		},
		template:
			'<div style="max-width: 320px"><BodyTextSelectedCitation v-bind="args" /></div>',
	}),
	args: {references, entries, generatedLabel: '[2]'},
};

/** A generated citation: the field is empty and its text follows the document. */
export const Numbered = {
	args: {
		citation: {
			position: 12,
			isCustom: false,
			text: '[1, 2]',
			referenceIds: ['286', '285'],
		},
		generatedLabel: '[1, 2]',
	},
};

/** A citation with its own text, which is no longer updated. */
export const Custom = {
	args: {
		citation: {
			position: 12,
			isCustom: true,
			text: 'see Bornmann et al., p. 4',
			referenceIds: ['285'],
		},
	},
};

/** The citation points at a reference that was removed from the publication. */
export const MissingReference = {
	args: {
		citation: {
			position: 12,
			isCustom: false,
			text: '[2]',
			referenceIds: ['999'],
		},
		generatedLabel: '[?]',
	},
};
