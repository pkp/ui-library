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
		<div v-else-if="store.reviewHasResponse">
			<p class="text-base-bold">
				{{
					reviewRound.authorResponse.dateConfirmed
						? t('editor.submission.reviewRound.authorResponse.completedBy', {
								userFullName:
									reviewRound.authorResponse.confirmationChangedByUser
										?.fullName,
							})
						: t('editor.submission.reviewRound.authorResponse.submittedOn', {
								date: formatShortDate(reviewRound.authorResponse.createdAt),
							})
				}}
			</p>
			<Badge v-if="reviewRound.authorResponse.lastModifiedByUser" class="mt-1">
				{{
					t('editor.submission.reviewRound.authorResponse.lastModifiedBy', {
						userFullName:
							reviewRound.authorResponse.lastModifiedByUser.fullName,
					})
				}}
			</Badge>
		</div>
		<div v-else-if="store.isResponseRequested">
			<p class="text-base-bold">
				{{
					t('editor.submission.reviewRound.authorResponse.responseRequested')
				}}
			</p>
			<p>
				<span v-if="reviewRound.dateAuthorResponseRequested">
					{{
						t('editor.submission.reviewRound.authorResponse.requestSentOn', {
							date: formatShortDate(reviewRound.dateAuthorResponseRequested),
						})
					}}
				</span>
				{{ t('editor.submission.reviewRound.authorResponse.awaitingResponse') }}
			</p>
		</div>
		<span v-else>
			{{ t('submission.dashboard.view.awaitingReviewsOrConfirmation') }}
		</span>
	</TableCell>
</template>

<script setup>
import {useLocalize} from '@/composables/useLocalize';
import {useDate} from '@/composables/useDate';
import {useReviewRoundAuthorResponseRequestStore} from '@/managers/ReviewRoundResponseManager/AuthorResponseRequestManager/AuthorResponseRequestManagerStore';

import Badge from '@/components/Badge/Badge.vue';
import TableCell from '@/components/Table/TableCell.vue';

const {t} = useLocalize();
const {formatShortDate} = useDate();
defineProps({
	author: {type: Object, required: true},
	reviewRound: {type: Object, required: true},
});

const store = useReviewRoundAuthorResponseRequestStore();
</script>
