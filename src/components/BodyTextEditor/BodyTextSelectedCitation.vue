<template>
	<form class="flex flex-col gap-4" @submit.prevent="save">
		<div>
			<h4 class="text-lg-semibold">
				{{ t('publication.bodyText.citation.references') }}
			</h4>
			<ul class="mt-2 flex flex-col gap-2">
				<li
					v-for="reference in citedReferences"
					:key="reference.id"
					class="flex items-start gap-2 text-base-normal"
				>
					<span
						v-if="reference.html"
						v-strip-unsafe-html="reference.html"
						class="bodyTextReferenceEntry min-w-0 break-words"
					/>
					<span v-else class="min-w-0 break-words">{{ reference.text }}</span>
				</li>
			</ul>
		</div>

		<FieldText
			name="customCitationText"
			size="large"
			:label="t('publication.bodyText.citation.customText')"
			:description="
				t('publication.bodyText.citation.customText.description', {
					number: generatedLabel,
				})
			"
			:value="customText"
			@input="customText = $event.target.value"
		/>

		<div>
			<PkpButton is-primary :is-disabled="!hasChanges" @click="save">
				{{ t('common.save') }}
			</PkpButton>
		</div>
	</form>
</template>

<script setup>
/**
 * Side-panel form for the citation selected in the body-text editor.
 *
 * A citation shows what the citation style gives it by default, and that
 * text follows the document. Saving a custom text turns it into a custom
 * citation: it shows exactly that text and is no longer updated. Saving an
 * empty text turns it back into a generated one.
 */
import {ref, computed} from 'vue';
import PkpButton from '@/components/Button/Button.vue';
import FieldText from '@/components/Form/fields/FieldText.vue';
import {useLocalize} from '@/composables/useLocalize';

const props = defineProps({
	/**
	 * The selected citation:
	 * `{position, isCustom, text, referenceIds}`.
	 */
	citation: {type: Object, required: true},
	/** References in SciFlow shape: `{id: string, rawReference: string}`. */
	references: {type: Array, default: () => []},
	/**
	 * The cited references as the citation style lists them:
	 * `{id, html, label}`, see `BodyTextReferenceList`.
	 */
	entries: {type: Array, default: () => []},
	/** What the citation shows when its text is generated. */
	generatedLabel: {type: String, default: ''},
});

const emit = defineEmits([
	/** Save was pressed. Payload: `{customText}`, empty for a generated citation. */
	'save',
]);

const {t} = useLocalize();

/** The form starts from the citation it is shown for; the parent gives each
 *  citation its own instance, so it is not re-synced from props later. */
const savedCustomText = computed(() =>
	props.citation.isCustom ? props.citation.text : '',
);
const customText = ref(savedCustomText.value);
const hasChanges = computed(
	() => customText.value.trim() !== savedCustomText.value,
);

const citedReferences = computed(() =>
	props.citation.referenceIds.map((id) => {
		const reference = props.references.find((item) => item.id === id);
		const entry = props.entries.find((item) => item.id === id);
		const rawText =
			reference?.rawReference ??
			t('publication.bodyText.citation.missingReference', {id});
		return {
			id,
			html: entry?.html ?? null,
			// As it was entered, after its number in a numbered style.
			text: entry?.label ? `${entry.label} ${rawText}` : rawText,
		};
	}),
);

function save() {
	if (!hasChanges.value) return;
	emit('save', {customText: customText.value.trim()});
}
</script>
