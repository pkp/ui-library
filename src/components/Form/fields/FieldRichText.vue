<script>
import FieldRichTextarea from './FieldRichTextarea.vue';

export default {
	name: 'FieldRichText',
	extends: FieldRichTextarea,
	props: {
		/** A localized string for the button to open formatting options. */
		i18nFormattingLabel: {
			type: String,
			required: true,
		},

		/** Must be `oneline`. */
		size: {
			type: String,
			default() {
				return 'oneline';
			},
			validator(value) {
				return ['oneline'].includes(value);
			},
		},

		/**
		 * Toolbar actions
		 *
		 * This is the same as the `toolbar` prop of FieldRichTextarea
		 * except that all toolbar controls will be nested in the
		 * formatGroup action.
		 */
		formatToolbar: {
			type: String,
			default() {
				return 'bold italic underline superscript subscript';
			},
		},

		// @see 5.0+ : https://www.tiny.cloud/docs/configure/content-filtering/#invalid_elements
		// @see 6.0+ : https://www.tiny.cloud/docs/tinymce/latest/content-filtering/#invalid_elements
		invalidElements: {
			type: String,
			default() {
				return 'em,strong,br';
			},
		},

		// @see 5.0+ : https://www.tiny.cloud/docs/configure/content-filtering/#valid_elements
		// @see 6.0+ : https://www.tiny.cloud/docs/tinymce/latest/content-filtering/#valid_elements
		validElements: {
			type: String,
			default() {
				return 'b,i,u,sup,sub';
			},
		},
	},
	computed: {
		/**
		 * TinyMce init properties
		 *
		 * @see https://www.tinymce.com/docs/configure/
		 * @return {Object}
		 */
		compiledInit() {
			let init = FieldRichTextarea.computed.compiledInit.apply(this);
			delete init.url_converter_callback;

			return {
				...init,
				...{
					// Need to set to <div> wrapper, to resolve deprecated option forced_root_block of empty string
					// @see https://github.com/tinymce/tinymce/discussions/7342
					forced_root_block: 'div',

					// Place the toolbar after the input in the DOM so that the tab
					// order matches the visual order: input, then the formatting button.
					toolbar_location: 'bottom',

					toolbar_groups: {
						formatgroup: {
							icon: 'text-color',
							tooltip: this.i18nFormattingLabel,
							// One group, so that the arrow keys reach every button
							items: this.formatToolbar.replace(/\s*\|\s*/g, ' ').trim(),
						},
					},

					content_css: $.pkp.app.tinyMceOneLineContentCSS,

					// @see 6.0+ : https://www.tiny.cloud/docs/tinymce/6/content-formatting/
					// @see 5.0+ : https://www.tiny.cloud/docs/configure/content-formatting/#formats
					formats: {
						bold: [{inline: 'b', remove: 'all', exact: true}],
						italic: [{inline: 'i', remove: 'all', exact: true}],
						underline: [{inline: 'u', remove: 'all', exact: true}],
						subscript: [{inline: 'sub', remove: 'all', exact: true}],
						superscript: [{inline: 'sup', remove: 'all', exact: true}],
					},

					extended_valid_elements: 'b,i',
					invalid_elements: this.invalidElements,
					valid_elements: this.validElements,

					setup: (editor) => {
						// Disable new line by preventing enter key
						editor.on('keyDown', (event) => {
							if (parseInt(event.keyCode) === 13) {
								event.preventDefault();
								event.stopPropagation();
								return;
							}
						});

						editor.on('PostProcess', function (ed) {
							// TinyMCE by default inserts a wrapper <p> around the content
							// for each editor. We need to set forced_root_block with value "div"
							// to use this as the wrapper, and then remove as a workaround to a
							// deprecated option & value "{ forced_root_block: '' }"
							// @see https://github.com/tinymce/tinymce/discussions/7342
							ed.content = ed.content.replace(/<\/?div>/g, '');
						});
					},
				},
			};
		},
	},
	mounted() {
		document.addEventListener('keydown', this.leavePopupToolbar, true);
	},
	beforeUnmount() {
		document.removeEventListener('keydown', this.leavePopupToolbar, true);
	},
	methods: {
		/**
		 * When TinyMCE emits the blur event
		 */
		blur() {
			FieldRichTextarea.methods.blur.apply(this);
			this.closeToolbar();
		},

		/**
		 * Close the popup toolbar
		 *
		 * The popup toolbar remains open after the user moves focus away from
		 * the input field. This seems to be a bug with our implementation.
		 * It could not be reproduced in TinyMCE's official codepen examples.
		 *
		 * This is a workaround that closes the popup toolbar when the TinyMCE
		 * editor fires the `blur` event.
		 */
		closeToolbar() {
			const toolbarButton = this.getOpenToolbarButton();
			if (toolbarButton) {
				const focusEl = document.activeElement;
				toolbarButton.click();
				if (focusEl) {
					focusEl.focus();
				}
			}
		},

		/**
		 * Get the button that opened the popup toolbar, if it is open
		 *
		 * @return {Element|null}
		 */
		getOpenToolbarButton() {
			return this.$el.querySelector(
				'.tox-tbtn[aria-haspopup][aria-expanded="true"]',
			);
		},

		/**
		 * Leave the popup toolbar with Tab or Shift+Tab
		 *
		 * TinyMCE keeps focus on the same button when Tab is pressed in the
		 * popup toolbar. Close the popup instead, move focus back to the button
		 * that opened it and let the browser continue from there. TinyMCE
		 * renders the popup outside of this component.
		 *
		 * @param {KeyboardEvent} event
		 */
		leavePopupToolbar(event) {
			if (event.key !== 'Tab' || !event.target.closest?.('.tox-tinymce-aux')) {
				return;
			}
			const toolbarButton = this.getOpenToolbarButton();
			if (toolbarButton) {
				toolbarButton.click();
				toolbarButton.focus();
				event.stopImmediatePropagation();
			}
		},
	},
};
</script>

<style lang="less">
@import '../../../styles/_import';

.pkpFormField--richTextArea__control--oneline {
	display: flex;
	height: 2.5rem;

	.tox-tinymce {
		height: calc(
			2.5rem - 2px
		) !important; // Don't cover bottom border of field control
	}

	.tox .tox-editor-container {
		flex-direction: row;
	}

	.tox .tox-edit-area {
		margin-inline-start: 1rem;
	}

	.tox-editor-header {
		border-inline-start: @bg-border;
		margin-inline-start: 0.5rem;
	}

	.tox .tox-toolbar__primary {
		border-bottom: none;
	}

	.pkpFormField--richTextarea__controlFooter {
		order: -1; // Move to before the input
		width: 2.5rem;
		padding: 0.5rem;
		border-top: none;
		border-inline-end: @bg-border;
	}
}
</style>
