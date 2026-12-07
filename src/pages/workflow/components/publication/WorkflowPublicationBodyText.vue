<template>
	<div v-show="!isPreviewing">
		<BodyTextEditor
			:key="`${props.publication.id}:${activeLocale}`"
			ref="editorRef"
			:submission-id="props.submission.id"
			:publication-id="props.publication.id"
			:citations="props.publication.citations"
			:locale="activeLocale"
			:import-file="importFile"
			@locales-loaded="contentLocales = $event"
			@import-finished="clearImportParams"
		>
			<template #content-language>
				<div
					v-if="Object.keys(contentLocales).length"
					class="flex flex-wrap items-center justify-between gap-x-4 border-b border-light px-4"
					role="group"
					:aria-label="t('publication.bodyText.language')"
				>
					<strong>{{ t('publication.bodyText.language') }}</strong>
					<div class="flex flex-wrap gap-x-4">
						<button
							v-for="(label, locale) in contentLocales"
							:key="locale"
							type="button"
							class="border-b-2 py-3 text-lg-medium"
							:class="
								locale === activeLocale
									? 'border-current text-heading'
									: 'border-transparent text-primary'
							"
							:aria-pressed="locale === activeLocale"
							:disabled="isExporting || editorRef?.isSaving"
							@click="requestLocale(locale)"
						>
							{{ label }}
						</button>
					</div>
				</div>
			</template>
			<template #document-actions="{canConvert}">
				<DropdownActions
					ref="exportDropdownRef"
					class="body-text-export"
					direction="right"
					:label="t('common.export')"
					:actions="[
						{
							name: 'exportHTML',
							label: t('publication.bodyText.exportToHTML'),
							disabled: !canConvert || isExporting,
							actionFn: exportHTML,
						},
						{
							name: 'previewPDF',
							label: `${t('common.preview')}: PDF`,
							disabled: !canConvert || isExporting,
							actionFn: openPDFPreview,
						},
					]"
				/>
				<p v-if="exportStatus" role="status" aria-live="polite">
					{{ exportStatus }}
				</p>
			</template>
		</BodyTextEditor>
	</div>
	<WorkflowPublicationBodyTextPDF
		v-if="isPreviewing"
		:html="previewHTML"
		:locale="previewLocale"
		:save-pdf="savePDF"
		@edit="closePDFPreview"
	/>
</template>

<script setup>
/**
 * Workflow-side wrapper around the body-text editor: wires it to the
 * workflow store's navigation guard and to the auto-import request the
 * File Manager's "Send to Text Editor" action puts into the URL.
 */
import {ref, computed, watch, nextTick, onMounted, onBeforeUnmount} from 'vue';
import BodyTextEditor from '@/components/BodyTextEditor/BodyTextEditor.vue';
import DropdownActions from '@/components/DropdownActions/DropdownActions.vue';
import WorkflowPublicationBodyTextPDF from './WorkflowPublicationBodyTextPDF.vue';
import {useBodyTextConversion} from './useBodyTextConversion.js';
import {useQueryParams} from '@/composables/useQueryParams';
import {useLocalize} from '@/composables/useLocalize';
import {useModal} from '@/composables/useModal';
import {useWorkflowStore} from '@/pages/workflow/workflowStore';

const props = defineProps({
	submission: {type: Object, required: true},
	publication: {type: Object, required: true},
});

const {t} = useLocalize();
const workflowStore = useWorkflowStore();
const editorRef = ref(null);
const activeLocale = ref(props.publication.locale);
const contentLocales = ref({});
const {openDialog} = useModal();

function requestLocale(locale) {
	if (locale === activeLocale.value) return;
	const editor = editorRef.value;
	if (!editor?.isDirty) {
		activeLocale.value = locale;
		return;
	}
	openDialog({
		title: t('publication.bodyText.saveChangesTitle'),
		message: t('publication.bodyText.switchLanguage', {
			from: contentLocales.value[activeLocale.value],
			to: contentLocales.value[locale],
		}),
		actions: [
			{
				label: t('publication.bodyText.saveAndSwitch'),
				callback: async (close) => {
					close();
					if (
						(await editor.saveDocument()) &&
						editorRef.value === editor &&
						!editor.isDirty
					) {
						activeLocale.value = locale;
					}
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
const exportDropdownRef = ref(null);
const {
	isPreviewing,
	previewHTML,
	previewLocale,
	isExporting,
	exportStatus,
	previewPDF,
	savePDF,
	exportHTML,
} = useBodyTextConversion({
	submissionId: props.submission.id,
	publicationId: props.publication.id,
	getHTML: () => editorRef.value.getHTML(),
	getLocale: () => activeLocale.value,
	onGalleySaved: () => workflowStore.triggerDataChange(),
});

watch(isPreviewing, (value) => (workflowStore.isFocusedContent = value));
onBeforeUnmount(() => (workflowStore.isFocusedContent = false));

async function openPDFPreview() {
	// Release the fullscreen focus trap before displaying a separate preview.
	editorRef.value.exitFullscreen();
	await previewPDF();
}

async function closePDFPreview() {
	isPreviewing.value = false;
	await nextTick();
	exportDropdownRef.value?.$el?.querySelector('button')?.focus();
}

/**
 * ?importFileUrl=...&importFileName=... asks the editor to import that file
 * once its own document is loaded; the parameters are cleared when it is
 * done so a reload does not import again.
 */
const queryParams = useQueryParams();
const importFile = computed(() =>
	queryParams.importFileUrl && queryParams.importFileName
		? {url: queryParams.importFileUrl, fileName: queryParams.importFileName}
		: null,
);

function clearImportParams() {
	queryParams.importFileUrl = null;
	queryParams.importFileName = null;
}

const navigationGuard = (item) => {
	if (!editorRef.value?.isDirty) return true;
	const currentKey = workflowStore.sideMenuProps?.activeItemKey;
	if (item?.key && item.key === currentKey) return true;
	return window.confirm(t('form.dataHasChanged'));
};

onMounted(() => {
	if (typeof workflowStore.setNavigationGuard === 'function') {
		workflowStore.setNavigationGuard(navigationGuard);
	}
});

onBeforeUnmount(() => {
	if (typeof workflowStore.setNavigationGuard === 'function') {
		workflowStore.setNavigationGuard(null);
	}
});
</script>

<style scoped>
.body-text-export :deep([aria-haspopup='menu']) {
	@apply text-lg-semibold text-primary;
	padding-block: 0.4375rem;
}

.body-text-export :deep([role='menu']) {
	margin-top: 0.25rem;
}
</style>
