import '@/styles/frontend-theme.css';
import PkpCommentsSection from '../PkpCommentsSection.vue';
import {http, HttpResponse} from 'msw';

const commentsApiUrl =
	'https://mock/index.php/publicknowledge/api/v1/comments/public';

// Comments for the whole submission, newest version first, as the API returns them
const mockComments = [
	{
		id: 1,
		publicationId: 100,
		userId: 5,
		commentText:
			'This is a fascinating study that provides valuable insights into the research methodology. The authors have done an excellent job presenting their findings.',
		createdAt: '2024-01-15 10:30:00',
		isApproved: true,
		isReported: false,
		userName: 'Maria Rodriguez',
		userAffiliation: 'University of Barcelona, Department of Biology',
		userOrcidDisplayValue: 'https://orcid.org/0000-0002-1234-5678',
		isUserOrcidAuthenticated: true,
	},
	{
		id: 2,
		publicationId: 100,
		userId: 8,
		commentText:
			'I have a question about the statistical methods used in Table 3. Could the authors clarify the choice of significance threshold?',
		createdAt: '2024-01-16 14:45:00',
		isApproved: true,
		isReported: false,
		userName: 'James Chen',
		userAffiliation: 'National Taiwan University, Statistics Department',
		userOrcidDisplayValue: null,
		isUserOrcidAuthenticated: false,
	},
	{
		id: 3,
		publicationId: 99,
		userId: 15,
		commentText:
			'This earlier version of the paper had some issues that were addressed in the revision. Good to see the improvements.',
		createdAt: '2023-12-01 11:20:00',
		isApproved: true,
		isReported: false,
		userName: 'David Kim',
		userAffiliation: 'Seoul National University',
		userOrcidDisplayValue: null,
		isUserOrcidAuthenticated: false,
	},
	{
		id: 4,
		publicationId: 99,
		userId: 12,
		commentText:
			'The discussion section raises important points about future research directions. I would be interested to see follow-up studies on this topic.',
		createdAt: '2023-11-20 09:15:00',
		isApproved: true,
		isReported: false,
		userName: 'Sarah Thompson',
		userAffiliation: 'Oxford University, Research Institute',
		userOrcidDisplayValue: 'https://orcid.org/0000-0003-9876-5432',
		isUserOrcidAuthenticated: true,
	},
];

const defaultArgs = {
	submissionId: 90,
	latestPublicationId: 100,
	publications: [
		{id: 100, version: 2, url: 'https://mock/article/view/90/version/100'},
		{id: 99, version: 1, url: 'https://mock/article/view/90/version/99'},
	],
	itemsPerPage: 3,
	loginUrl: 'https://mock/index.php/publicknowledge/login',
	allCommentsCount: mockComments.length,
};

function commentsHandler(comments) {
	return http.get(commentsApiUrl, ({request}) => {
		const params = new URL(request.url).searchParams;
		const offset = Number(params.get('offset') || 0);
		const count = Number(params.get('count') || comments.length);
		return HttpResponse.json({
			items: comments.slice(offset, offset + count),
			itemsMax: comments.length,
		});
	});
}

function loggedOutDecorator(story) {
	const originalUser = window.pkp.currentUser;
	window.pkp.currentUser = null;
	return {
		components: {story},
		unmounted() {
			window.pkp.currentUser = originalUser;
		},
		template: '<story />',
	};
}

export default {
	title: 'Frontend/PkpCommentsSection',
	component: PkpCommentsSection,
	render: (args) => ({
		components: {PkpCommentsSection},
		setup() {
			return {args};
		},
		template: '<PkpCommentsSection v-bind="args" />',
	}),
};

export const Primary = {
	args: defaultArgs,
	parameters: {
		msw: {handlers: [commentsHandler(mockComments)]},
	},
};

export const StateLoggedOut = {
	name: 'State: Logged Out User',
	args: defaultArgs,
	parameters: {
		msw: {handlers: [commentsHandler(mockComments)]},
		docs: {
			description: {
				story:
					'A reader who is not logged in sees a prompt with a login link instead of the new comment form.',
			},
		},
	},
	decorators: [loggedOutDecorator],
};

export const StateNoComments = {
	name: 'State: No Comments',
	args: {...defaultArgs, allCommentsCount: 0},
	parameters: {
		msw: {handlers: [commentsHandler([])]},
	},
};

export const StateOnlyOlderVersionComments = {
	name: 'State: Comments Only On Older Versions',
	args: {...defaultArgs, allCommentsCount: 2},
	parameters: {
		msw: {
			handlers: [
				commentsHandler(mockComments.filter((c) => c.publicationId === 99)),
			],
		},
		docs: {
			description: {
				story:
					'When the latest version has no comments yet, a notice precedes the comments on previous versions.',
			},
		},
	},
};
