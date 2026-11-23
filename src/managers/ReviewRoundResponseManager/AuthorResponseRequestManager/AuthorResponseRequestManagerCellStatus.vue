<template>
	<TableCell>
		<div v-if="store.canRequestReviewRoundAuthorResponse">
			<p class="text-base-bold capitalize">
				{{ t('editor.submission.reviewRound.authorResponse.readyToInvite') }}
			</p>
			<p>
				{{ t('editor.submission.reviewRound.authorResponse.editorCanRequest') }}
			</p>
		</div>
		<span
			v-else-if="reviewRound.authorResponse?.dateConfirmed"
			class="text-base-bold"
		>
			{{
				t('editor.submission.reviewRound.authorResponse.completedBy', {
					userFullName:
						reviewRound.authorResponse.confirmationChangedByUser?.fullName,
				})
			}}
		</span>
		<span v-else-if="store.reviewHasResponse" class="text-base-bold">
			{{
				t('editor.submission.reviewRound.authorResponse.submittedOn', {
					date: formatShortDate(reviewRound.authorResponse.createdAt),
				})
			}}
		</span>
		<div v-else-if="store.isResponseRequested">
			<p class="text-base-bold">
				{{
					t('editor.submission.reviewRound.authorResponse.responseRequested')
				}}
			</p>
			<p>
				{{ t('editor.submission.reviewRound.authorResponse.awaitingResponse') }}
			</p>
		</div>
		<span v-else>
			{{ t('submission.dashboard.view.awaitingReviewsOrConfirmation') }}
		</span>
	</TableCell>
</template>

<script setup>
import TableCell from '@/components/Table/TableCell.vue';
import {useLocalize} from '@/composables/useLocalize';
import {useDate} from '@/composables/useDate';
import {useReviewRoundAuthorResponseRequestStore} from '@/managers/ReviewRoundResponseManager/AuthorResponseRequestManager/AuthorResponseRequestManagerStore';

const {t} = useLocalize();
const {formatShortDate} = useDate();
defineProps({
	author: {type: Object, required: true},
	reviewRound: {type: Object, required: true},
});

const store = useReviewRoundAuthorResponseRequestStore();
</script>
