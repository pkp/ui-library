import {defineStore} from 'pinia';
import {ref, reactive} from 'vue';
import {useFetchPaginated} from '@/composables/useFetchPaginated';
import {useUrl} from '@/frontend/composables/usePkpUrl';
import {usePkpModal} from '@/frontend/composables/usePkpModal';
import {usePkpFetch} from '@/frontend/composables/usePkpFetch';
import {usePkpLocalize} from '@/frontend/composables/usePkpLocalize';

export const usePkpCommentsStore = defineStore('pkpComments', () => {
	// Global state
	const submissionId = ref(0);
	const publications = ref([]);
	const latestPublicationId = ref(null);
	const itemsPerPage = ref(10);
	const loginUrl = ref('');
	const commentsCountPerPublication = ref({});
	const allCommentsCount = ref(0);
	const commentText = ref('');
	const reportText = ref('');
	const isCommentSubmitting = ref(false);
	const nestedStyles = ref({});

	// Version-specific state stored in a Map
	const versionStates = ref({});

	/**
	 * Initialize the store with global configuration
	 * @param {Object} props - Configuration object
	 * @param {Array<Object>} [props.publications=[]] - Array of publication objects with id and version
	 * @param {number|null} props.latestPublicationId - ID of the latest publication
	 * @param {number} [props.itemsPerPage=10] - Number of items per page
	 * @param {string} props.loginUrl - URL for login redirect
	 * @param {Object} [props.commentsCountPerPublication={}] - Comments count per publication
	 * @param {number} [props.allCommentsCount=0] - Total comments count across all publications
	 */
	function initialize(
		{
			submissionId: _submissionId,
			publications: _publications = [],
			latestPublicationId: _latestPublicationId,
			itemsPerPage: _itemsPerPage = 10,
			loginUrl: _loginUrl,
			commentsCountPerPublication: _commentsCountPerPublication = {},
			allCommentsCount: _allCommentsCount = 0,
		},
		_nestedStyles = {},
	) {
		submissionId.value = _submissionId;
		// Set publications array
		publications.value = _publications || [];

		latestPublicationId.value = _latestPublicationId;
		itemsPerPage.value = _itemsPerPage;
		loginUrl.value = _loginUrl;
		commentsCountPerPublication.value = _commentsCountPerPublication;
		allCommentsCount.value = _allCommentsCount;
		nestedStyles.value = _nestedStyles;

		// Load comments only for publications that have some. The count already
		// includes the current user's own unapproved comments.
		publications.value.forEach((publication) => {
			if (commentsCountPerPublication.value[publication.id] > 0) {
				loadComments(publication.id);
			}
		});
	}

	// Get current user (global)
	function getCurrentUser() {
		return pkp.currentUser;
	}

	// Login redirect (global)
	function login() {
		window.location = loginUrl.value;
	}

	// Get or create version-specific state
	function getVersionState(publicationId) {
		if (!versionStates.value[publicationId]) {
			versionStates.value[publicationId] = reactive({
				comments: [],
				showMoreCommentsCount: 0,
				currentPage: 0,
				pageCount: 0,
			});
		}
		return versionStates.value[publicationId];
	}

	// Get comments for a specific publication
	function getComments(publicationId) {
		return getVersionState(publicationId).comments;
	}

	// Get count of remaining comments that can be loaded for a specific publication
	function getShowMoreCommentsCount(publicationId) {
		return getVersionState(publicationId).showMoreCommentsCount;
	}

	// Update comment text
	function updateCommentText(value) {
		commentText.value = value;
	}

	// Get version label for a specific publication
	function getVersionLabel(publicationId) {
		const {t} = usePkpLocalize();
		const commentsInThisVersion =
			commentsCountPerPublication.value[publicationId] || 0;

		// Try to find the publication object to get its version
		const publication = publications.value.find(
			(pub) => pub.id === publicationId,
		);
		const version = publication ? publication.version : publicationId;

		return t('userComment.versionWithCount', {
			versionLabel: version,
			versionCommentsCount: commentsInThisVersion,
		});
	}

	// Get publication object by ID
	function getPublication(publicationId) {
		return publications.value.find((pub) => pub.id === publicationId);
	}

	// Check if a publication is the latest
	function isLatestPublication(publicationId) {
		return publicationId === latestPublicationId.value;
	}

	// Check if there are more comments to load
	function hasMoreComments(publicationId) {
		const versionState = getVersionState(publicationId);
		return versionState.pageCount > versionState.currentPage;
	}

	// Load comments for a specific publication
	async function loadComments(publicationId, refresh = false) {
		const versionState = getVersionState(publicationId);
		const {apiUrl} = useUrl(`comments/public?publicationIds=${publicationId}`);

		versionState.currentPage = refresh ? 1 : versionState.currentPage + 1;
		const {items, pagination, fetch} = useFetchPaginated(apiUrl, {
			currentPage: versionState.currentPage,
			pageSize: itemsPerPage.value,
		});

		await fetch();

		versionState.comments = refresh
			? items.value
			: [...versionState.comments, ...items.value];

		versionState.pageCount = pagination.value.pageCount;

		// Update the total amount of comments for this publication
		const commentsInThisVersion = pagination.value.itemCount;
		commentsCountPerPublication.value[publicationId] = commentsInThisVersion;

		versionState.showMoreCommentsCount =
			commentsInThisVersion - versionState.comments.length;
	}

	// Add a comment for a specific publication
	async function addComment(publicationId) {
		if (
			!isLatestPublication(publicationId) ||
			!getCurrentUser() ||
			!commentText.value.trim() ||
			isCommentSubmitting.value
		) {
			return;
		}

		isCommentSubmitting.value = true;

		const {apiUrl} = useUrl('comments');

		const {fetch: submitComment, isSuccess} = usePkpFetch(apiUrl, {
			method: 'POST',
			body: {
				submissionId,
				commentText: commentText.value,
			},
		});

		await submitComment();

		if (isSuccess.value) {
			commentText.value = '';
			await loadComments(publicationId, true);
		}

		isCommentSubmitting.value = false;
	}

	// Get available actions for a comment
	function getCommentActions(publicationId, comment) {
		const {t} = usePkpLocalize();
		const actions = [];
		const currentUser = getCurrentUser();

		if (currentUser && currentUser.id !== comment.userId) {
			actions.push({
				label: t('userComment.report'),
				name: 'commentReport',
			});
		}

		if (currentUser && currentUser.id === comment.userId) {
			actions.push({
				label: t('userComment.deleteComment'),
				name: 'commentDelete',
			});
		}

		return actions;
	}

	// Delete a comment
	function commentDelete(publicationId, comment) {
		const currentUser = getCurrentUser();

		if (!currentUser || currentUser.id !== comment.userId) {
			throw new Error('Only the comment author can delete the comment');
		}

		const {t} = usePkpLocalize();
		const {openDialog, openDialogNetworkError} = usePkpModal();
		openDialog({
			title: t('userComment.deleteComment'),
			message: t('userComment.deleteCommentConfirmation', {
				comment: comment.commentText,
			}),
			modalStyle: 'negative',
			actions: [
				{
					label: t('common.delete'),
					isDisabled: true,
					callback: async (close) => {
						const {apiUrl} = useUrl(`comments/${comment.id}`);
						const {fetch: deleteComment, isSuccess} = usePkpFetch(apiUrl, {
							onError: () => true,
							method: 'DELETE',
						});
						await deleteComment();
						if (isSuccess.value) {
							// Remove the comment from the list and from the version's count.
							// The "show more" count needs no update: the comment was a loaded one.
							const versionState = getVersionState(publicationId);
							versionState.comments = versionState.comments.filter(
								(c) => c.id !== comment.id,
							);
							commentsCountPerPublication.value[publicationId] = Math.max(
								0,
								(commentsCountPerPublication.value[publicationId] || 0) - 1,
							);
							// An approved comment is also counted in "All Comments (n)".
							if (comment.isApproved) {
								allCommentsCount.value = Math.max(
									0,
									allCommentsCount.value - 1,
								);
							}
						} else {
							openDialogNetworkError();
						}

						close();
					},
				},
				{
					label: t('common.cancel'),
					isSecondary: true,
					callback: (close) => close(),
				},
			],
		});
	}

	// Report a comment
	function commentReport(publicationId, comment) {
		const {t} = usePkpLocalize();
		const {openDialog} = usePkpModal();
		reportText.value = '';

		openDialog({
			title: t('userComment.reportComment'),
			comment,
			bodyComponent: 'PkpCommentReportDialog',
			bodyProps: {
				comment,
				reportText: reportText,
				styles: nestedStyles.value.PkpCommentReportDialog,
				'onUpdate:reportText': (value) => {
					reportText.value = value;
				},
			},
			actions: [
				{
					label: t('form.submit'),
					isPrimary: true,
					callback: async (close) => {
						if (reportText.value.trim() === '') {
							return;
						}
						await performCommentReport(
							publicationId,
							comment,
							reportText.value,
						);
						close();
					},
				},
				{
					label: t('common.cancel'),
					isSecondary: true,
					callback: (close) => close(),
				},
			],
		});
	}

	// Perform the actual comment report
	async function performCommentReport(publicationId, comment, reportText) {
		const currentUser = getCurrentUser();

		if (!currentUser || !reportText.trim()) {
			return;
		}

		const commentId = comment.id;
		const {apiUrl} = useUrl(`comments/${commentId}/reports`);

		const {fetch: postReport, isSuccess} = usePkpFetch(apiUrl, {
			method: 'POST',
			body: {
				note: reportText,
			},
		});

		await postReport();

		if (isSuccess.value) {
			const versionState = getVersionState(publicationId);
			versionState.comments.forEach((comment) => {
				if (comment.id === commentId) {
					comment.isReported = true;
				}
			});
		}
	}

	return {
		// Global state
		submissionId,
		publications,
		latestPublicationId,
		itemsPerPage,
		loginUrl,
		commentsCountPerPublication,
		allCommentsCount,
		commentText,
		reportText,
		updateCommentText,
		isCommentSubmitting,

		// Global actions
		initialize,
		getCurrentUser,
		login,

		// Version-specific getters
		getComments,
		getVersionLabel,
		getPublication,
		isLatestPublication,
		hasMoreComments,
		getShowMoreCommentsCount,

		// Version-specific actions
		loadComments,
		addComment,
		getCommentActions,
		commentDelete,
		commentReport,
	};
});
