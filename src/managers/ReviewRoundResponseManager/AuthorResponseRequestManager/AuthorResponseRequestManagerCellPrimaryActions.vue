<template>
	<TableCell>
		<div class="-ms-3 flex flex-col">
			<PkpButton
				v-for="action in store.getAuthorItemPrimaryActions({
					author,
					reviewRound,
				})"
				:key="action.name"
				is-link
				@click="store[action.name](author)"
			>
				{{ action.label }}
			</PkpButton>
		</div>
	</TableCell>
</template>

<script setup>
import TableCell from '@/components/Table/TableCell.vue';
import PkpButton from '@/components/Button/Button.vue';
import {useReviewRoundAuthorResponseRequestStore} from './AuthorResponseRequestManagerStore';

defineProps({
	author: {
		type: Object,
		required: true,
	},
	reviewRound: {
		type: Object,
		required: true,
	},
});

const store = useReviewRoundAuthorResponseRequestStore();
</script>
