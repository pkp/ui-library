import BodyTextReferenceList from './BodyTextReferenceList.vue';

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
	{
		id: '287',
		rawReference:
			'Piwowar, H., Priem, J., Larivière, V., Alperin, J. P., Matthias, L., Norlander, B., Farley, A., West, J., & Haustein, S. (2018). The state of OA: a large-scale analysis of the prevalence and impact of Open Access articles. PeerJ, 6, e4375.',
	},
];

export default {
	title: 'Components/BodyTextEditor/ReferenceList',
	component: BodyTextReferenceList,
	render: (args) => ({
		components: {BodyTextReferenceList},
		setup() {
			return {args};
		},
		template:
			'<div style="max-width: 320px"><BodyTextReferenceList v-bind="args" /></div>',
	}),
};

/** No style loaded yet; the reference at the editor's selection is highlighted. */
export const Default = {
	args: {references, canInsert: true, highlightedIds: ['286']},
};

/** A numbered style, references without structured data: cited ones first. */
export const NumberedUnstructured = {
	args: {
		references,
		canInsert: true,
		entries: [
			{id: '287', html: null, label: '[1]', isUnstructured: true},
			{id: '285', html: null, label: '[2]', isUnstructured: true},
		],
	},
};

/**
 * A citation style: cited references in the style's order and formatting.
 * A reference without structured data is shown as it was entered.
 */
export const WithCitationStyle = {
	args: {
		references,
		canInsert: true,
		entries: [
			{
				id: '285',
				html: 'Bornmann, L., Haunschild, R., Boyack, K. W., Marx, W., &#38; Minx, J. C. (2022). How relevant is climate change research for climate change policy? An empirical analysis based on Overton data. <i>PLoS ONE</i>, <i>17</i>(9), e0274693.',
				label: null,
			},
			{id: '286', html: null, label: null, isUnstructured: true},
		],
	},
};
