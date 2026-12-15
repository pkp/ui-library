<template>
	<div
		class="pkpFormField pkpFormField--richTextarea"
		:class="{'-isFocused': isFocused, 'pkpFormField--richTextarea--rtl': isRTL}"
	>
		<div class="pkpFormField__heading">
			<FormFieldLabel
				:id="labelId"
				:control-id="controlId"
				:label="label"
				:locale-label="localeLabel"
				:is-required="showRequired"
				:required-label="t('common.required')"
				:multilingual-label="multilingualLabel"
				class="align-middle"
				@click="focusEditor"
			/>
			<Tooltip
				v-if="isPrimaryLocale && tooltip"
				aria-hidden="true"
				:tooltip="tooltip"
				label=""
			/>
			<span
				v-if="isPrimaryLocale && tooltip"
				:id="describedByTooltipId"
				v-strip-unsafe-html="tooltip"
				class="-screenReader"
			/>
		</div>
		<div
			v-if="isPrimaryLocale && description"
			:id="describedByDescriptionId"
			v-strip-unsafe-html="description"
			class="pkpFormField__description semantic-defaults"
		/>
		<div
			class="pkpFormField__control pkpFormField--richTextarea__control"
			:class="'pkpFormField--richTextArea__control--' + size"
		>
			<Editor
				:id="controlId"
				ref="editor"
				v-model="currentValue"
				class="pkpFormField__input pkpFormField--richTextarea__input"
				license-key="gpl"
				:toolbar="toolbar"
				:plugins="plugins"
				:init="compiledInit"
				@focus="focus"
				@blur="blur"
			/>
			<div
				v-if="(isMultilingual && locales.length > 1) || wordLimit"
				class="pkpFormField--richTextarea__controlFooter"
			>
				<MultilingualProgress
					v-if="isMultilingual && locales.length > 1"
					:id="multilingualProgressId"
					:count="multilingualFieldsCompleted"
					:total="locales.length"
				/>
				<div v-if="wordLimit" class="pkpFormField--richTextarea__wordLimit">
					<Icon
						v-if="wordCount > wordLimit"
						icon="Error"
						class="h-4 w-4"
						:inline="true"
					/>
					{{
						replaceLocaleParams(wordCountLabel, {
							count: wordCount,
							limit: wordLimit,
						})
					}}
				</div>
			</div>
			<slot name="footer" />
			<component
				:is="footerComponent.name"
				v-if="footerComponent"
				v-bind="footerComponent.componentProps"
			/>
		</div>
		<FieldError
			v-if="errors && errors.length"
			:id="describedByErrorId"
			:messages="errors"
		/>
	</div>
</template>

<script>
// Tinymce must be loaded before Vue
import 'tinymce/tinymce';
import 'tinymce/icons/default';
import 'tinymce/themes/silver';
import 'tinymce/plugins/code';
import 'tinymce/plugins/image';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/models/dom';
import Editor from '@tinymce/tinymce-vue';
import FieldBase from './FieldBase.vue';
import debounce from 'debounce';
import FormFieldLabel from '@/components/Form/FormFieldLabel.vue';
import Icon from '@/components/Icon/Icon.vue';
import Tooltip from '@/components/Tooltip/Tooltip.vue';
import MultilingualProgress from '@/components/MultilingualProgress/MultilingualProgress.vue';
import FieldError from '@/components/Form/FieldError.vue';

// Whether the last interaction was with the keyboard and not with a pointer
let isUsingKeyboard = false;
document.addEventListener('keydown', () => (isUsingKeyboard = true), true);
document.addEventListener('pointerdown', () => (isUsingKeyboard = false), true);

/**
 * Make the toolbar a single tab stop, following the WAI-ARIA toolbar pattern
 *
 * TinyMCE keeps the toolbar out of the tab order and expects users to press
 * Alt+F10, then use the arrow keys within a group and Tab between groups.
 * Instead, the toolbar becomes one tab stop with a roving tabindex: Tab
 * moves into the toolbar, the arrow keys (and Home/End) move between all
 * buttons, and Tab or Shift+Tab move out again. Shift+Tab from the content
 * returns to the last used button. Enter and Space activate a button while
 * focus stays in the toolbar. Escape returns to the content, and TinyMCE's
 * Alt+F10 still works.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/
 * @param {Object} editor TinyMCE editor instance
 */
function applyToolbarKeyboardPattern(editor) {
	const container = editor.getContainer();
	const toolbar = container.querySelector('.tox-toolbar__primary');
	if (!toolbar) {
		return;
	}
	const itemSelector =
		'.tox-toolbar__group > .tox-tbtn:not([disabled]), .tox-toolbar__group > .tox-split-button:not([disabled])';
	const getItems = () => [...toolbar.querySelectorAll(itemSelector)];
	const setTabStop = (item) => {
		getItems().forEach((i) =>
			i.setAttribute('tabindex', i === item ? '0' : '-1'),
		);
	};

	// One toolbar that holds groups of buttons. TinyMCE makes every group a
	// toolbar instead.
	toolbar.setAttribute('role', 'toolbar');

	// TinyMCE can render the groups after the editor is initialized, disable
	// buttons, and move groups to the popup with more buttons and back when
	// the width changes. Keep the last used button as the tab stop while it
	// is in the toolbar, the first button otherwise.
	let lastUsed = null;
	const refresh = () => {
		toolbar
			.querySelectorAll('.tox-toolbar__group')
			.forEach((group) => group.setAttribute('role', 'group'));
		const items = getItems();
		if (items.length) {
			setTabStop(items.includes(lastUsed) ? lastUsed : items[0]);
		}
	};
	refresh();
	new MutationObserver(refresh).observe(toolbar, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ['disabled'],
	});

	// Remember the last used button as the tab stop
	toolbar.addEventListener('focusin', (event) => {
		const item = event.target.closest(itemSelector);
		if (item) {
			lastUsed = item;
			setTabStop(item);
		}
	});

	// The capture phase is used because TinyMCE handles the keys on the same
	// container element.
	container.addEventListener(
		'keydown',
		(event) => {
			const item = event.target.closest(itemSelector);
			if (!item || !toolbar.contains(item)) {
				return;
			}
			if (event.key === 'Tab') {
				// Let the browser move focus out of the toolbar
				event.stopImmediatePropagation();
				return;
			}
			if (event.key === 'Escape') {
				// TinyMCE returns focus to the content, but leaves the key to
				// others, such as a modal that closes with Escape.
				editor.focus();
				event.preventDefault();
				event.stopImmediatePropagation();
				return;
			}
			const items = getItems();
			const index = items.indexOf(item);
			// The buttons are in the reverse visual order in a right-to-left toolbar
			const isRtl = getComputedStyle(toolbar).direction === 'rtl';
			let target;
			switch (event.key) {
				case isRtl ? 'ArrowLeft' : 'ArrowRight':
					target = items[(index + 1) % items.length];
					break;
				case isRtl ? 'ArrowRight' : 'ArrowLeft':
					target = items[(index - 1 + items.length) % items.length];
					break;
				case 'Home':
					target = items[0];
					break;
				case 'End':
					target = items[items.length - 1];
					break;
				default:
					return;
			}
			target.focus();
			event.preventDefault();
			event.stopImmediatePropagation();
		},
		true,
	);

	// TinyMCE moves focus to the content when a command runs, unless the
	// command is called with `skip_focus`. Keep focus on a button that was
	// activated with the keyboard. A popup toolbar is rendered outside of the
	// editor container.
	const isOnToolbarButton = () =>
		isUsingKeyboard &&
		(toolbar.contains(document.activeElement) ||
			!!document.activeElement?.closest(
				'.tox-tinymce-aux .tox-toolbar__group',
			));
	const execCommand = editor.execCommand.bind(editor);
	editor.execCommand = (command, ui, value, args) =>
		execCommand(
			command,
			ui,
			value,
			isOnToolbarButton() ? {...args, skip_focus: true} : args,
		);
}

export default {
	name: 'FieldRichTextarea',
	components: {
		Editor,
		FormFieldLabel,
		Icon,
		Tooltip,
		MultilingualProgress,
		FieldError,
	},
	extends: FieldBase,
	props: {
		/** Provide config properties for TinyMCE's `init` method. Any props you pass will be merged with defaults and can override them. See [TinyMCE documentation](https://www.tiny.cloud/docs/configure/integration-and-setup/). */
		init: {
			type: Object,
			default() {
				return {};
			},
		},
		/**  Specify plugins the TinyMCE editor should load. See [TinyMCE documentation](https://www.tiny.cloud/docs/configure/integration-and-setup/#plugins). */
		plugins: {
			type: Array,
			required: true,
		},
		/** One of `default` or `large`. */
		size: {
			type: String,
			default() {
				return 'default';
			},
			validator(value) {
				return ['default', 'large'].includes(value);
			},
		},
		/** Provide the TinyMCE editor with a custom toolbar. See [TinyMCE documentation](https://www.tinymce.com/docs/configure/editor-appearance/#toolbar). */
		toolbar: {
			type: String,
			required: true,
		},
		/** Optionally provide a URL where images and other files can be uploaded. You still need to add the appropriate buttons and plugins to the `toolbar` and `plugins` props. The most common use is the [image](https://www.tiny.cloud/docs/plugins/image/) plugin. */
		uploadUrl: {
			type: String,
			default() {
				return '';
			},
		},
		wordCountLabel: {
			type: String,
			default() {
				return '';
			},
		},
		/** Optionally provide a word limit and the editor will display the word count as they type. */
		wordLimit: {
			type: Number,
			default() {
				return 0;
			},
		},
		/** Optionally provide a footer component to render below the editor. Used if the field is configured via JSON instead of slot */
		footerComponent: {
			type: [Object, String],
			default() {
				return null;
			},
		},
	},
	data() {
		return {
			isFocused: false,
			wordCount: 0,
		};
	},
	computed: {
		/** @see FieldBase.computed.currentValue */
		currentValue: {
			get() {
				return this.isMultilingual ? this.value[this.localeKey] : this.value;
			},
			set: function (newVal) {
				this.$emit('change', this.name, 'value', newVal, this.localeKey);
				debounce(this.setWordCount, 250)();
			},
		},
		/**
		 * ID attribute for the element where the toolbar should be placed
		 *
		 * @return {String}
		 */
		toolbarId() {
			return this.compileId('toolbar');
		},

		/**
		 * TinyMce init properties
		 *
		 * @see https://www.tinymce.com/docs/configure/
		 * @return {Object}
		 */
		compiledInit() {
			var self = this;
			var urlConverterCallback = function (url) {
				// removes script_host from smarty variables
				const smartyVariable = /\{\$(\w*)\}/.exec(url);
				if (smartyVariable) {
					url = smartyVariable[0];
				}
				return url;
			};
			return {
				/* non editable*/
				noneditable_regexp: /\{\$[\w]+\}/g, // Regex to match {$variable} patterns (adjust [\w]+ if your variables allow other characters)
				noneditable_class: 'mceNonEditable pkpTag', // Default; change if you want a custom class
				license_key: 'gpl',
				sandbox_iframes: false,
				skin_url: pkp?.tinyMCE?.skinUrl,
				content_css: $.pkp.app.tinyMceContentCSS,
				paste_data_images: true,
				relative_urls: false,
				remove_script_host: false,
				convert_urls: true,
				urlconverter_callback: urlConverterCallback,
				directionality: this.isRTL ? 'rtl' : 'ltr',
				menubar: false,
				statusbar: false,
				entity_encoding: 'raw',
				browser_spellcheck: true,
				contextmenu: false,
				language:
					$.pkp?.plugins?.generic?.tinymceplugin?.tinymceParams?.language,
				language_url:
					$.pkp?.plugins?.generic?.tinymceplugin?.tinymceParams?.language_url,
				// See: https://www.tiny.cloud/docs/general-configuration-guide/upload-images/#rollingyourimagehandler
				images_upload_handler(blobInfo, progress) {
					return new Promise((resolve, reject) => {
						const data = new FormData();
						data.append('file', blobInfo.blob(), blobInfo.filename());
						return $.ajax({
							method: 'POST',
							url: self.uploadUrl,
							data: data,
							processData: false,
							contentType: false,
							headers: {
								'X-Csrf-Token': pkp.currentUser.csrfToken,
							},
							success(r) {
								resolve(r.url);
							},
							error(r) {
								reject(r.responseJSON.error);
							},
						});
					});
				},
				init_instance_callback: (editor) => {
					// The inline toolbar only appears after the field has been focused.
					// This mimics the focus event, without actually changing the user's
					// focus.
					editor.fire('focus');
					editor.fire('blur');
					applyToolbarKeyboardPattern(editor);
					this.setEditorLabel();
				},
				...this.init,
			};
		},
		/**
		 * A unique id for the label
		 *
		 * The label needs its own id, so that the editor can refer to it.
		 */
		labelId() {
			return this.compileId('label');
		},
		/**
		 * The text of the label, as screen readers announce it
		 */
		editorLabel() {
			const label = this.localeLabel ? this.multilingualLabel : this.label;
			return this.showRequired
				? `${label} ${this.t('common.required')}`
				: label;
		},
		/**
		 * Is this field for language in a RTL language?
		 */
		isRTL() {
			const direction = document.body.getAttribute('dir');
			return direction === 'rtl';
		},
	},
	watch: {
		value(newVal, oldVal) {
			if (newVal === oldVal) {
				return;
			}
			if (this.isMultilingual) {
				newVal = newVal[this.localeKey];
			}
			debounce(this.setWordCount, 250)();
			this.$emit('change', this.name, 'value', newVal, this.localeKey);
		},
		describedByIds() {
			this.setEditorLabel();
		},
		editorLabel() {
			this.setEditorLabel();
		},
	},
	mounted() {
		debounce(this.setWordCount, 1000)();
	},
	methods: {
		/**
		 * When the input control loses focus
		 */
		blur() {
			this.isFocused = false;
		},

		/**
		 * When the input control gets focus
		 */
		focus() {
			this.isFocused = true;
		},

		/**
		 * Move focus to the editor, like a label does for its form control
		 */
		focusEditor() {
			this.$refs.editor?.getEditor()?.focus();
		},

		/**
		 * Name the editor with the field's label
		 *
		 * The label's `for` attribute refers to the textarea, which TinyMCE
		 * hides, and TinyMCE names every editing area "Rich Text Area".
		 *
		 * The editing area and the toolbar get the label. The editor's
		 * container gets the field's descriptions, which screen readers read
		 * when focus enters the editor, and not again when focus moves between
		 * the toolbar and the editing area. The container has no name, as it
		 * would be read in addition to the name of the editing area.
		 */
		setEditorLabel() {
			const editor = this.$refs.editor?.getEditor();
			const container = editor?.getContainer();
			if (!container) {
				return;
			}
			// The editing area is in the document of an iframe, from where it can
			// not refer to the label.
			editor.getBody()?.setAttribute('aria-label', this.editorLabel);
			// Screen readers otherwise announce the editing area as a frame
			editor.iframeElement?.setAttribute('role', 'presentation');
			container
				.querySelector('.tox-toolbar__primary')
				?.setAttribute('aria-labelledby', this.labelId);
			if (this.describedByIds) {
				container.setAttribute('aria-describedby', this.describedByIds);
			} else {
				container.removeAttribute('aria-describedby');
			}
		},

		/**
		 * Update the word count based on the current value
		 */
		setWordCount() {
			if (!this.wordLimit || !this.currentValue || !this.$refs.editor) {
				this.wordCount = 0;
				return;
			}
			const words = this.$refs.editor
				.getEditor()
				.getContent({format: 'text'})
				.match(/\S+/g);
			if (words !== null) {
				this.wordCount = words.length;
				return;
			}
			this.wordCount = 0;
		},
	},
};
</script>

<style lang="less">
@import '../../../styles/_import';

.pkpFormField--richTextarea__control {
	border: @bg-border;
	border-radius: @radius;

	&:hover {
		border-color: @shade;
	}
}

.pkpFormField--richTextarea.-isFocused .pkpFormField--richTextarea__control {
	border-color: @primary;

	&:after {
		content: '';
		position: absolute;
		top: 0;
		left: 0;
		bottom: 0;
		width: 3px;
		background: @primary;
		z-index: 1;
	}
}

.pkpFormField--richTextarea__controlFooter {
	display: flex;
	align-items: center;
	padding: 0.5rem 1rem;
	border-top: @bg-border;
	font-size: @font-tiny;
	line-height: @line-sml;
}

.pkpFormField--richTextarea__wordLimit {
	margin-left: auto;
}

// Override tinymce styles
.pkpFormField--richTextarea__control {
	.pkpFormField--richTextarea__input,
	.tox-tinymce {
		border: none;
		width: 100%;
		height: 15em !important;
	}

	.tox .tox-toolbar,
	.tox .tox-toolbar__overflow,
	.tox .tox-toolbar__primary {
		background: @lift;
		border-bottom: @bg-border;
	}

	.tox-tbtn:not(:first-child) {
		margin-left: 0.25rem;
	}

	.tox-tbtn__select-label {
		color: @primary;
		text-decoration: underline;
	}
}

.pkpFormField--richTextArea__control--large {
	.pkpFormField--richTextarea__input,
	.tox-tinymce {
		height: 35em !important;
	}
}

// Align the TinyMCE toolbar correctly when it is used for a
// RTL language. The `directionality` config property is passed
// to TinyMCE, but it doesn't seem to effect the toolbar.
.pkpFormField--richTextarea--rtl {
	// Override TinyMCE style
	.tox.tox.tox {
		direction: rtl;
	}
}
</style>
