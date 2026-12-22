<template>
	<SideModalBody>
		<template #pre-title>
			{{ workflowStore.submissionId }}
			<span class="ms-3">
				<Spinner
					size-variant="big"
					:message="t('common.refreshingData')"
					:class="
						progressStore.screensInProgress.includes('modal_1')
							? ''
							: 'invisible'
					"
				/>
			</span>
		</template>
		<template #title>
			<span v-if="selectedPublication" class="underline">
				{{ selectedPublication.authorsStringShort }}
			</span>
			<span v-else>{{ workflowStore.props.title }}</span>
		</template>
		<template v-if="selectedPublication" #description>
			<span
				v-strip-unsafe-html="
					localizeSubmission(
						selectedPublication.fullTitle,
						selectedPublication.locale,
					)
				"
			></span>
		</template>
		<template v-if="submission" #post-description>
			<StageBubble :extended-stage="workflowStore.extendedStage">
				<span class="text-lg-normal">
					{{ workflowStore.stageLabel }}
				</span>
			</StageBubble>
		</template>
		<template v-if="submission" #actions>
			<div class="flex gap-x-4">
				<component
					:is="workflowStore.Components[item.component] || item.component"
					v-bind="item.props"
					v-for="(item, index) in workflowStore.headerItems"
					:key="itemKey(item, index)"
				/>
			</div>
		</template>
		<SideModalLayoutMenu2Columns
			:hide-heading="workflowStore.isFocusedContent"
			:hide-controls="workflowStore.isFocusedContent"
		>
			<template #menu>
				<nav ref="nav" class="sticky top-0 flex flex-none" :style="{maxHeight}">
					<SideMenu
						v-bind="workflowStore.sideMenuProps"
						width-variant="compact"
					></SideMenu>
				</nav>
			</template>
			<template #heading>
				<h2>{{ workflowStore.menuTitle }}</h2>
			</template>
			<template
				v-if="workflowStore.primaryControlsLeft?.length"
				#publication-controls-left
			>
				<div class="flex flex-col gap-y-2" data-cy="workflow-controls-left">
					<template v-for="(item, index) in workflowStore.primaryControlsLeft">
						<div v-if="Array.isArray(item)" :key="`${index}`">
							<div class="flex gap-x-2">
								<component
									:is="
										workflowStore.Components[subitem.component] ||
										subitem.component
									"
									v-bind="subitem.props"
									v-for="(subitem, subindex) in item"
									:key="itemKey(subitem, subindex)"
								/>
							</div>
						</div>
						<component
							:is="workflowStore.Components[item.component] || item.component"
							v-else
							v-bind="item.props"
							:key="itemKey(item, index, 'else ')"
						/>
					</template>
				</div>
			</template>
			<template
				v-if="workflowStore.primaryControlsRight?.length"
				#publication-controls-right
			>
				<div class="flex gap-x-3" data-cy="workflow-controls-right">
					<component
						:is="workflowStore.Components[item.component] || item.component"
						v-bind="item.props"
						v-for="(item, index) in workflowStore.primaryControlsRight"
						:key="itemKey(item, index)"
					/>
				</div>
			</template>

			<template #primary>
				<div
					class="flex flex-col bg-secondary"
					:class="workflowStore.isFocusedContent ? '' : 'gap-y-5 p-5'"
					data-cy="workflow-primary-items"
				>
					<component
						:is="workflowStore.Components[item.component] || item.component"
						v-bind="item.props"
						v-for="(item, index) in workflowStore.primaryItems"
						:key="itemKey(item, index)"
					/>
				</div>
			</template>
			<template v-if="workflowStore.actionItems?.length" #actions>
				<div
					class="flex flex-col items-start space-y-3 p-4"
					data-cy="workflow-action-items"
				>
					<component
						:is="workflowStore.Components[item.component] || item.component"
						v-for="(item, index) in workflowStore.actionItems"
						v-bind="item.props"
						:key="itemKey(item, index)"
					></component>
				</div>
			</template>
			<template v-if="workflowStore.secondaryItems?.length" #secondary>
				<div
					class="flex flex-col space-y-4 p-4"
					data-cy="workflow-secondary-items"
				>
					<component
						:is="workflowStore.Components[item.component] || item.component"
						v-for="(item, index) in workflowStore.secondaryItems"
						v-bind="item.props"
						:key="itemKey(item, index)"
					></component>
				</div>
			</template>
		</SideModalLayoutMenu2Columns>
	</SideModalBody>
</template>

<script setup>
import {computed, nextTick, onMounted, ref, watch} from 'vue';
import {useElementSize} from '@vueuse/core';
import {storeToRefs} from 'pinia';
import SideMenu from '@/components/SideMenu/SideMenu.vue';
import SideModalBody from '@/components/Modal/SideModalBody.vue';
import StageBubble from '@/components/StageBubble/StageBubble.vue';
import Spinner from '@/components/Spinner/Spinner.vue';
import {useWorkflowStore} from './workflowStore';
import {useProgressStore} from '@/stores/progressStore';
import SideModalLayoutMenu2Columns from '@/components/Modal/SideModalLayoutMenu2Columns.vue';

import {useLocalize} from '@/composables/useLocalize';
const {localizeSubmission} = useLocalize();

const workflowStore = useWorkflowStore();
const progressStore = useProgressStore();

const {submission, selectedPublication} = storeToRefs(workflowStore);

const nav = ref(null);
const scrollContainer = ref(null);
const navInset = ref(0);

onMounted(() => {
	scrollContainer.value = nav.value?.closest('.pkp-modal-scroll-container');
	// The nav is sticky, so its offsetTop changes as you scroll. Use the parent's offset instead.
	navInset.value = nav.value?.parentElement.offsetTop ?? 0;
});

const {height: scrollContainerHeight} = useElementSize(scrollContainer);

const maxHeight = computed(() =>
	scrollContainerHeight.value
		? `${Math.floor(scrollContainerHeight.value) - navInset.value}px`
		: null,
);

// Each section should open at the top, rather than keeping the previous scroll position.
// The watch fires before the new section renders, so use nextTick.
watch(
	() => workflowStore.sideMenuProps.activeItemKey,
	() => nextTick(() => scrollContainer.value?.scrollTo({top: 0})),
);

/**
 * The identity of a configured item: its place, its component and its
 * namespace, plus the item's own `key` when the config sets one (an item
 * whose content changes with its props, like WorkflowPublicationForm on
 * each Publication section, is remounted rather than reused).
 */
function itemKey(item, index, prefix = '') {
	return `${prefix}${index} - ${item.component} - ${item?.props?.namespace} - ${item.key}`;
}
</script>
