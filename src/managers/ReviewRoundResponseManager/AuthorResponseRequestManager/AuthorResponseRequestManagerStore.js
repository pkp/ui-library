import {defineComponentStore} from '@/utils/defineComponentStore';
import {computed, toRefs} from 'vue';
import {useReviewRoundAuthorResponseConfig} from './useReviewRoundAuthorResponseConfig';
import {useExtender} from '@/composables/useExtender';
import {useUrlSearchParams} from '@vueuse/core';
import {useUrl} from '@/composables/useUrl';
import {
	ConfirmedReviewAssignmentStatuses,
	useSubmission,
} from '@/composables/useSubmission';
import {useFetch} from '@/composables/useFetch';
import {useModal} from '@/composables/useModal';
import AuthorResponseViewModal from '@/managers/ReviewRoundResponseManager/AuthorResponseViewModal.vue';
import {
	isAuthorResponsePublic,
	useAuthorResponse,
} from '@/managers/ReviewRoundResponseManager/useAuthorResponse';
import {useLocalize} from '@/composables/useLocalize';
import {useDataChanged} from '@/composables/useDataChanged';
export const useReviewRoundAuthorResponseRequestStore = defineComponentStore(
	'useReviewRoundAuthorResponseRequestStore',
	(props) => {
		const extender = useExtender();
		const {t} = useLocalize();

		const {
			submission,
			reviewRound,
			reviewRoundId,
			contextMinReviewsPerSubmission,
			stageId,
		} = toRefs(props);

		const {apiUrl: participantApiUrl} = useUrl(
			`submissions/${submission.value.id}/participants/${stageId.value}`,
		);

		const {apiUrl: publicationUrl} = useUrl(
			`submissions/${submission.value.id}/publications/${reviewRound.value.publicationId ?? submission.value.currentPublicationId}`,
		);

		const {data: publication, fetch: fetchPublication} =
			useFetch(publicationUrl);

		fetchPublication();

		const {data: participants, fetch: fetchParticipants} =
			useFetch(participantApiUrl);

		fetchParticipants();

		const {
			checkMinimumConsideredReviews,
			getActiveReviewAssignments,
			getReviewAssignmentsForRound,
		} = useSubmission();

		const {triggerDataChange} = useDataChanged(() =>
			Promise.all([fetchParticipants(), fetchPublication()]),
		);

		const authorReviewResponseRequestConfig = extender.addFns(
			useReviewRoundAuthorResponseConfig(),
		);

		/**
		 * Get the list of assigned authors
		 */
		const authors = computed(() => {
			return (
				participants.value?.filter((p) =>
					p.stageAssignments?.some(
						(sa) =>
							sa.stageAssignmentUserGroup?.roleId === pkp.const.ROLE_ID_AUTHOR,
					),
				) || []
			);
		});

		// Disabled users are left out of participants, so an empty list once loaded means nobody can respond
		const hasNoActiveAuthors = computed(
			() => !!participants.value && !authors.value.length,
		);

		// A submitted response stays visible even once its author is unassigned or disabled, so it can still be managed
		const authorRows = computed(() => {
			// The row's actions need both, so hold the rows back rather than open a window on half-loaded data
			if (!participants.value || !publication.value) {
				return [];
			}

			const rows = [...authors.value];
			const submitter = reviewRound.value.authorResponse?.submittedByUser;

			if (submitter && !rows.some((author) => author.id === submitter.id)) {
				rows.push(submitter);
			}

			return rows;
		});

		/**
		 * Determine if the review round has an author response.
		 */
		const reviewHasResponse = computed(
			() => !!reviewRound.value.authorResponse,
		);

		const isResponseRequested = computed(
			() => !!reviewRound.value.isAuthorResponseRequested,
		);

		/**
		 * Navigate to page where editor can request author to submit review response.
		 */
		function navigateToRequestAuthorReviewResponsePage() {
			const queryParamsUrl = useUrlSearchParams();

			const urlSearchParams = new URLSearchParams({
				...queryParamsUrl,
				workflowSubmissionId: submission.value.id,
			});

			const currentPageUrl = `dashboard/editorial?${urlSearchParams.toString()}`;
			const queryParams = {
				stageId: stageId.value,
				reviewRoundId: reviewRoundId.value,
				submissionId: submission.value.id,
				ret: currentPageUrl,
			};

			const {redirectToPage} = useUrl(
				`reviewResponse/requestAuthorResponse`,
				queryParams,
			);

			redirectToPage();
		}

		/**
		 * Determine if the author review response can be requested.
		 *
		 * Response can be requested if at least one of the following conditions are met:
		 * 1. The system requires a minimum number of reviews to be considered, and that minimum has been met.
		 * 2. All review assignments are confirmed.
		 * 3. The review round status is either accepted or revisions were requested.
		 * 4. An author response does not already exist.
		 *
		 */
		const canRequestReviewRoundAuthorResponse = computed(() => {
			const {hasMinimumReviewsCount, shouldMinimumReviewsBeConsidered} =
				checkMinimumConsideredReviews(
					submission.value,
					stageId.value,
					reviewRoundId.value,
					contextMinReviewsPerSubmission.value,
				);

			const reviewAssignments = getActiveReviewAssignments(
				getReviewAssignmentsForRound(
					submission.value.reviewAssignments,
					reviewRoundId.value,
				),
			);

			const areAllReviewAssignmentsConfirmed =
				!!reviewAssignments.length &&
				reviewAssignments.every((reviewAssignment) =>
					ConfirmedReviewAssignmentStatuses.includes(reviewAssignment.statusId),
				);

			const passesMinimumReviewsCheck =
				shouldMinimumReviewsBeConsidered && hasMinimumReviewsCount;

			return (
				!!authors.value.length &&
				!reviewHasResponse.value &&
				!isResponseRequested.value &&
				(passesMinimumReviewsCheck || areAllReviewAssignmentsConfirmed)
			);
		});

		const columns = computed(() =>
			authorReviewResponseRequestConfig.getColumns({reviewRound}),
		);
		const topItems = computed(() =>
			authorReviewResponseRequestConfig.getTopItems({
				submission: submission.value,
				stageId: stageId.value,
			}),
		);

		function getAuthorItemPrimaryActions({author, reviewRound}) {
			return authorReviewResponseRequestConfig.getAuthorItemPrimaryActions({
				author,
				reviewRound,
			});
		}

		function getAuthorItemActions({author, reviewRound}) {
			return authorReviewResponseRequestConfig.getAuthorItemActions({
				author,
				reviewRound,
				submission: submission.value,
				stageId: stageId.value,
			});
		}

		/**
		 * Open the read-only view of an existing author review response.
		 */
		function responseView() {
			const {openSideModal} = useModal();
			openSideModal(
				AuthorResponseViewModal,
				{
					submission: submission.value,
					stageId: stageId.value,
					reviewRound: reviewRound.value,
					authorOptions: publication.value.authors,
				},
				{onClose: triggerDataChange},
			);
		}

		/**
		 * Revert a completed author response, so it can be marked as complete again.
		 */
		function responseRevert() {
			const {openDialog, openDialogNetworkError} = useModal();

			openDialog({
				title: t('submission.reviewRound.authorResponse.revertDecision.title'),
				message: t(
					'submission.reviewRound.authorResponse.revertDecision.message',
				),
				modalStyle: 'negative',
				actions: [
					{
						label: t('editor.review.revertDecision'),
						isWarnable: true,
						callback: async (close) => {
							const {setCompleted} = useAuthorResponse({
								submission: submission.value,
								reviewRound: reviewRound.value,
								authorResponse: reviewRound.value.authorResponse,
							});
							const isReverted = await setCompleted(false);
							close();

							if (isReverted) {
								triggerDataChange();
							} else {
								openDialogNetworkError();
							}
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

		/**
		 * Delete an existing author response.
		 */
		async function responseDelete() {
			const {openDialog} = useModal();
			const isPublicResponse = isAuthorResponsePublic(
				reviewRound.value.authorResponse,
			);

			openDialog({
				title: isPublicResponse
					? t(
							'submission.reviewRound.authorResponse.delete.title.publiclyVisible',
						)
					: t('submission.reviewRound.authorResponse.delete.title'),
				message: isPublicResponse
					? t(
							'submission.reviewRound.authorResponse.delete.message.publiclyVisible',
						)
					: t('submission.reviewRound.authorResponse.delete.message'),
				modalStyle: 'negative',
				actions: [
					{
						label: t('submission.reviewRound.authorResponse.delete.button'),
						isWarnable: true,
						callback: async (close) => {
							const {apiUrl: responseUrl} = useUrl(
								`reviews/${submission.value.id}/${reviewRoundId.value}/authorResponse/${reviewRound.value.authorResponse.id}`,
							);
							const {fetch: deleteAuthorResponse, isSuccess} = useFetch(
								responseUrl,
								{
									method: 'DELETE',
								},
							);
							await deleteAuthorResponse();
							if (isSuccess.value) {
								triggerDataChange();
							}
							close();
						},
					},
					{
						label: t('common.cancel'),
						isSecondary: true,
						callback: (close) => {
							close();
						},
					},
				],
			});
		}

		return {
			columns,
			topItems,
			getAuthorItemPrimaryActions,
			getAuthorItemActions,
			responseView,
			responseDelete,
			responseRevert,
			authors,
			authorRows,
			hasNoActiveAuthors,
			reviewHasResponse,
			isResponseRequested,
			canRequestReviewRoundAuthorResponse,
			navigateToRequestAuthorReviewResponsePage,
			extender,
			props,
		};
	},
);
