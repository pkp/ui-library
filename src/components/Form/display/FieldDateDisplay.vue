<template>
	<FormDisplayItemBasic
		:heading-element="headingElement"
		:heading="field.label"
		:value="formatShortDate(field.value)"
	/>
</template>

<script setup>
import FormDisplayItemBasic from './FormDisplayItemBasic.vue';
import {useDate} from '@/composables/useDate';

const {formatShortDate} = useDate();

defineProps({
	field: {type: Object, required: true},
	headingElement: {required: true, type: String},
});
</script>
