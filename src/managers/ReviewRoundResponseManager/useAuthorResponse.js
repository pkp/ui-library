import {computed, ref} from 'vue';
import {useUrl} from '@/composables/useUrl';
import {useFetch} from '@/composables/useFetch';
import {useCurrentUser} from '@/composables/useCurrentUser';

// The roles the author response endpoints allow, other than the author submitting it
export function canManageAuthorResponse(submission, stageId) {
	const {hasCurrentUserAtLeastOneAssignedRoleInStage} = useCurrentUser();

	return hasCurrentUserAtLeastOneAssignedRoleInStage(submission, stageId, [
		pkp.const.ROLE_ID_SITE_ADMIN,
		pkp.const.ROLE_ID_MANAGER,
		pkp.const.ROLE_ID_SUB_EDITOR,
	]);
}

export function canViewAuthorResponseStatus(submission, stageId) {
	const {hasCurrentUserAtLeastOneAssignedRoleInStage} = useCurrentUser();

	return hasCurrentUserAtLeastOneAssignedRoleInStage(submission, stageId, [
		pkp.const.ROLE_ID_SITE_ADMIN,
		pkp.const.ROLE_ID_MANAGER,
		pkp.const.ROLE_ID_SUB_EDITOR,
		pkp.const.ROLE_ID_ASSISTANT,
	]);
}

// A completed response to publicly visible reviews, which belongs on the article page once the version is published
export function isAuthorResponsePublic(authorResponse) {
	return !!authorResponse?.isPublic && !!authorResponse?.dateConfirmed;
}

/** The author response, and the completion status an editor sets on it. */
export function useAuthorResponse({
	submission,
	reviewRound,
	authorResponse: _authorResponse,
}) {
	const authorResponse = ref(_authorResponse);

	const {apiUrl: authorResponseApiUrl} = useUrl(
		`reviews/${submission.id}/${reviewRound.id}/authorResponse/${_authorResponse.id}`,
	);

	const {
		fetch: fetchAuthorResponse,
		data: authorResponseData,
		isSuccess: isAuthorResponseLoaded,
		isLoading: isLoadingAuthorResponse,
	} = useFetch(authorResponseApiUrl);

	const markAs = ref('confirmed');

	const {apiUrl: confirmationApiUrl} = useUrl(
		`reviews/${submission.id}/${reviewRound.id}/authorResponse/${_authorResponse.id}/confirmation`,
	);

	const {
		fetch: sendCompletionStatus,
		isSuccess: isCompletionStatusSaved,
		isLoading: isSavingCompletionStatus,
	} = useFetch(confirmationApiUrl, {
		method: 'PUT',
		body: computed(() => ({markAs: markAs.value})),
	});

	const isCompleted = computed(() => !!authorResponse.value?.dateConfirmed);

	async function loadAuthorResponse() {
		await fetchAuthorResponse();

		if (isAuthorResponseLoaded.value) {
			authorResponse.value = authorResponseData.value;
		}
	}

	// Mark as Complete sends true, Revert Decision sends false
	async function setCompleted(isCompleted) {
		markAs.value = isCompleted ? 'confirmed' : 'reverted';
		await sendCompletionStatus();

		return isCompletionStatusSaved.value;
	}

	return {
		authorResponse,
		isCompleted,
		isLoadingAuthorResponse,
		isSavingCompletionStatus,
		loadAuthorResponse,
		setCompleted,
	};
}
