<template>
	<div
		v-if="Object.keys(locales).length"
		class="flex flex-wrap items-center justify-between gap-x-4 border-b border-light px-4"
		role="group"
		:aria-label="t('publication.bodyText.language')"
	>
		<strong>{{ t('publication.bodyText.language') }}</strong>
		<div class="flex flex-wrap gap-x-4">
			<button
				v-for="(label, locale) in locales"
				:key="locale"
				type="button"
				class="border-b-2 py-3 text-lg-medium"
				:class="
					locale === activeLocale
						? 'border-current text-heading'
						: 'border-transparent text-primary'
				"
				:aria-pressed="locale === activeLocale"
				:disabled="disabled"
				@click="emit('select', locale)"
			>
				{{ label }}
			</button>
		</div>
	</div>
</template>

<script setup>
import {useLocalize} from '@/composables/useLocalize';

defineProps({
	locales: {type: Object, required: true},
	activeLocale: {type: String, required: true},
	disabled: {type: Boolean, default: false},
});

const emit = defineEmits(['select']);
const {t} = useLocalize();
</script>
