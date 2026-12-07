import {computed} from 'vue';
import {useLocalize} from '@/composables/useLocalize';
import {useModal} from '@/composables/useModal';
import {useNotify} from '@/composables/useNotify';
import {useAuthorResponse} from './useAuthorResponse';
import {useAuthorResponseForm} from './useAuthorResponseForm';

import AuthorResponseFormModal from './AuthorResponseFormModal.vue';

/**
 * Drives the read-only author response modal and its Modify and Mark as Complete actions.
 */
export function useAuthorResponseView({
	submission,
	stageId,
	reviewRound,
	authorOptions,
}) {
	const {t} = useLocalize();
	const {openDialog, openSideModal, closeSideModal} = useModal();
	const {notify} = useNotify();

	const {
		authorResponse,
		isCompleted,
		isSavingCompletionStatus,
		loadAuthorResponse,
		setCompleted,
	} = useAuthorResponse({
		submission,
		reviewRound,
		authorResponse: reviewRound.authorResponse,
	});

	const {form, set, setAuthorResponseValues, isAuthor, isEditor} =
		useAuthorResponseForm(
			{submission, stageId, reviewRound, authorOptions},
			{inDisplayMode: true},
		);

	const modifiedByMessage = computed(() => {
		const fullName = authorResponse.value?.lastModifiedByUser?.fullName;

		return fullName
			? t('editor.submission.reviewRound.authorResponse.lastModifiedBy', {
					userFullName: fullName,
				})
			: null;
	});

	// Only the modal's own data; the response table reloads when the modal closes
	async function reloadAuthorResponse() {
		await loadAuthorResponse();
		setAuthorResponseValues(authorResponse.value);
	}

	async function onModified() {
		closeSideModal(AuthorResponseFormModal);
		notify(t('common.changesSaved'), 'success');
		await reloadAuthorResponse();
	}

	function modifyResponse() {
		openDialog({
			title: t('submission.reviewRound.authorResponse.modify.confirmTitle'),
			message: t(
				'submission.reviewRound.authorResponse.modify.confirmMessage',
				{
					userFullName: authorResponse.value.submittedByUser.fullName,
				},
			),
			modalStyle: 'primary',
			actions: [
				{
					label: t(
						'submission.reviewRound.authorResponse.modifyAuthorResponse',
					),
					isPrimary: true,
					callback: (close) => {
						close();
						openSideModal(AuthorResponseFormModal, {
							submission,
							stageId,
							reviewRound: {
								...reviewRound,
								authorResponse: authorResponse.value,
							},
							authorOptions,
							onSuccessFn: onModified,
						});
					},
				},
				{
					label: t('common.cancel'),
					isWarnable: true,
					callback: (close) => close(),
				},
			],
		});
	}

	function markAsComplete() {
		const message = t(
			'submission.reviewRound.authorResponse.markAsComplete.message',
		);

		openDialog({
			title: t('submission.reviewRound.authorResponse.markAsComplete.title'),
			message: authorResponse.value.isPublic
				? `${t('submission.reviewRound.authorResponse.markAsComplete.message.publiclyVisible')} ${message}`
				: message,
			modalStyle: 'primary',
			actions: [
				{
					label: t('editor.review.markAsComplete'),
					isPrimary: true,
					callback: async (close) => {
						close();

						if (await setCompleted(true)) {
							notify(
								t(
									'submission.reviewRound.authorResponse.markAsComplete.success',
								),
								'success',
							);
						}

						await reloadAuthorResponse();
					},
				},
				{
					label: t('common.cancel'),
					isWarnable: true,
					callback: (close) => close(),
				},
			],
		});
	}

	return {
		form,
		set,
		isAuthor,
		isEditor,
		modifiedByMessage,
		isCompleted,
		isSavingCompletionStatus,
		modifyResponse,
		markAsComplete,
	};
}
