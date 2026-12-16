<template>
	<DialogBody>
		<PkpForm v-bind="form" @cancel="closeDialog" @set="set" />
	</DialogBody>
</template>

<script setup>
import DialogBody from '@/components/Modal/DialogBody.vue';
import PkpForm from '@/components/Form/Form.vue';
import {useWorkflowVersionForm} from '../../composables/useWorkflowVersionForm';

const props = defineProps({
	mode: {
		type: String,
		default: 'createNewVersion',
		validator: (value) =>
			['createNewVersion', 'sendToTextEditor'].includes(value),
	},
	/** Passed by the dialog, closes only this dialog */
	onClose: {
		type: Function,
		required: true,
	},
	file: {
		type: Object,
		default: null,
	},
});

// Called without arguments: the dialog would read one as the origin of the close
function closeDialog() {
	props.onClose();
}

const {form, set} = useWorkflowVersionForm(props.mode, {
	closeDialog,
	file: props.file,
});
</script>
