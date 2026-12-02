<template>
	<p
		v-if="!references.length"
		class="rounded border border-dashed border-light p-3 text-center text-base-normal italic text-secondary"
	>
		{{ t('publication.bodyText.references.empty') }}
	</p>
	<div v-else class="flex flex-col gap-4">
		<!-- Cited references first, in the order the citation style lists them;
			then the ones the text does not cite yet. -->
		<section v-for="group in groups" :key="group.key">
			<h4 class="mb-2 flex items-center gap-2 text-base-bold">
				<Icon
					v-if="group.icon"
					:icon="group.icon"
					class="h-4 w-4 text-success"
					aria-hidden="true"
				/>
				{{ group.title }}
			</h4>
			<ol class="flex flex-col gap-2">
				<li
					v-for="{reference, entry} in group.items"
					:key="reference.id"
					class="group flex cursor-grab flex-col gap-1 rounded border border-dashed p-2 active:cursor-grabbing"
					:class="
						highlightedIdSet.has(reference.id)
							? 'border-primary'
							: 'border-light hover:border-dark'
					"
					draggable="true"
					@dragstart="handleDragStart($event, reference)"
				>
					<!-- The entry as the citation style formats it; a reference the
						style cannot format, or one not cited yet, as it was entered,
						after its number when the style numbers its references. -->
					<span
						v-if="entry?.html"
						v-strip-unsafe-html="entry.html"
						class="bodyTextReferenceEntry break-words text-base-normal"
					/>
					<span v-else class="break-words text-base-normal">
						{{ withNumber(reference.rawReference, entry) }}
					</span>
					<span
						v-if="entry?.isUnstructured"
						class="text-sm-normal italic text-secondary"
					>
						{{ t('publication.bodyText.references.unstructured') }}
					</span>
					<span class="flex flex-wrap items-center gap-1">
						<!-- mousedown is cancelled so the click does not take the focus,
							and with it the cursor, away from the editor. -->
						<PkpButton
							size-variant="compact"
							:is-disabled="!canInsert"
							@mousedown.prevent
							@click="emit('insert-citation', reference)"
						>
							{{ t('publication.bodyText.references.cite') }}
						</PkpButton>
						<span
							class="rounded border border-dashed border-light px-1 text-sm-normal uppercase text-secondary opacity-25 group-hover:opacity-100"
							aria-hidden="true"
						>
							{{ t('publication.bodyText.references.drag') }}
						</span>
					</span>
				</li>
			</ol>
		</section>
	</div>
</template>

<script setup>
/**
 * The body-text editor's reference list: every reference of the publication
 * can be dragged into the editor, or inserted at the cursor with its "Cite"
 * button, to place an in-text citation. Cited references are listed first,
 * apart from the ones not cited yet. References cited in the current
 * selection (or anywhere in the document when nothing is selected) are
 * highlighted.
 *
 * It replaces SciFlow's `<sciflow-reference-list>` web component and keeps
 * its drag payload, which is what the editor's citation feature accepts on
 * drop. What a dropped or cited reference does to the text is the editor's.
 */
import {computed} from 'vue';
import PkpButton from '@/components/Button/Button.vue';
import Icon from '@/components/Icon/Icon.vue';
import {useLocalize} from '@/composables/useLocalize';

const props = defineProps({
	/** References in SciFlow shape: `{id: string, rawReference: string}`. */
	references: {type: Array, default: () => []},
	/**
	 * The cited references in the order the citation style lists them:
	 * `{id, html, label, isUnstructured}`. `html` is the formatted entry, or
	 * null to show the reference as it was entered; `label` is the number a
	 * numbered style gives such a reference, shown in front of it. They are
	 * followed by the references not cited yet.
	 */
	entries: {type: Array, default: () => []},
	/** Ids of the references to highlight. */
	highlightedIds: {type: Array, default: () => []},
	/** Whether the editor has a cursor that a citation can be inserted at. */
	canInsert: {type: Boolean, default: false},
});

/**
 * The editor only takes a drop that carries this type with the value
 * `sidebar`; the reference itself is in a JSON payload.
 */
const REFERENCE_MIME_TYPE = 'application/x-sciflow-reference';

const emit = defineEmits([
	/** The "Cite" button of a reference was pressed. Payload: the reference. */
	'insert-citation',
]);

const {t} = useLocalize();

const highlightedIdSet = computed(() => new Set(props.highlightedIds));

/** The references in two groups, cited and not cited yet; an empty group is left out. */
const groups = computed(() => {
	const referenceById = new Map(
		props.references.map((reference) => [reference.id, reference]),
	);
	const cited = [];
	for (const entry of props.entries) {
		const reference = referenceById.get(entry.id);
		if (!reference) continue;
		cited.push({reference, entry});
		referenceById.delete(entry.id);
	}
	const notCited = [...referenceById.values()].map((reference) => ({
		reference,
		entry: null,
	}));
	return [
		{
			key: 'cited',
			title: t('publication.bodyText.references.cited', {count: cited.length}),
			icon: 'Complete',
			items: cited,
		},
		{
			key: 'notCited',
			title: t('publication.bodyText.references.notCited', {
				count: notCited.length,
			}),
			icon: null,
			items: notCited,
		},
	].filter((group) => group.items.length);
});

/** A reference as it was entered, after its number in a numbered style. */
function withNumber(rawReference, entry) {
	return entry?.label ? `${entry.label} ${rawReference}` : rawReference;
}

function handleDragStart(event, reference) {
	const transfer = event.dataTransfer;
	if (!transfer) return;

	transfer.effectAllowed = 'copy';
	transfer.setData(REFERENCE_MIME_TYPE, 'sidebar');
	transfer.setData(
		'application/json',
		JSON.stringify({type: 'reference', id: reference.id}),
	);
}
</script>
