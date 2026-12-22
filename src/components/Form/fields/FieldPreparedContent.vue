<template>
	<field-rich-textarea
		v-bind="textareaProps"
		ref="textarea"
		:init="compiledInit"
		:value="renderedValue"
		@change="fieldChanged"
	>
		<template slot="footer">
			<slot name="footer" />
			<modal
				:closeLabel="__('common.close')"
				:name="preparedContentId"
				:title="insertModalLabel"
				@close="closeInsertModal"
			>
				<insert-content
					:insertLabel="insertLabel"
					:items="preparedContent"
					:itemsLabel="preparedContentLabel"
					:searchLabel="searchLabel"
					ref="insertContent"
					@insert="insert"
				/>
			</modal>
		</template>
	</field-rich-textarea>
</template>

<script>
import FieldRichTextarea from './FieldRichTextarea.vue';
import InsertContent from '@/components/InsertContent/InsertContent.vue';
import Modal from '@/components/Modal/Modal.vue';
import preparedContent from '../../../mixins/preparedContent';

export default {
	name: 'FieldPreparedContent',
	extends: FieldRichTextarea,
	mixins: [preparedContent],
	components: {
		FieldRichTextarea,
		InsertContent,
		Modal,
	},
	props: {
		/** @see InsertContent.props.insertLabel */
		insertLabel: {
			type: String,
			required: true,
		},

		/**
		 * The title of the modal to insert content
		 */
		insertModalLabel: {
			type: String,
			required: true,
		},

		/** @see InsertContent.props.preparedContent */
		preparedContent: {
			type: Array,
			default() {
				return [];
			},
		},

		/** @see InsertContent.props.itemsLabel */
		preparedContentLabel: {
			type: String,
			required: true,
		},

		/** @see InsertContent.props.searchLabel */
		searchLabel: {
			type: String,
			default() {
				return '';
			},
		},
	},
	data() {
		return {
			resetFocusTo: null,
		};
	},
	computed: {
		/**
		 * Get the props that should be passed down to
		 * the FieldRichTextarea component
		 *
		 * Searches parent components recursively to look
		 * for accepted props
		 */
		textareaProps() {
			let props = {};
			let parent = FieldRichTextarea;
			while (parent) {
				Object.keys(parent.props).forEach((key) => {
					if (typeof this[key] !== 'undefined') {
						props[key] = this[key];
					}
				});
				parent = parent.extends ? parent.extends : null;
			}

			// TinyMCE 6+ reads the toolbar before the setup runs, so the insert
			// button is added here instead of in setup
			if (this.preparedContent.length && typeof props.toolbar === 'string') {
				props.toolbar += ' | pkpInsert';
			}

			return props;
		},

		/**
		 * ID attribute for the prepared content modal
		 *
		 * @return {String}
		 */
		preparedContentId() {
			return this.compileId('preparedContent');
		},

		/**
		 * TinyMce init properties
		 *
		 * @see https://www.tinymce.com/docs/configure/
		 * @return {Object}
		 */
		compiledInit() {
			let self = this;

			// Add the insert content button
			const setup = function (editor) {
				if (self.init.setup) {
					self.init.setup.call(this, editor);
				}
				if (self.preparedContent.length) {
					editor.ui.registry.addButton('pkpInsert', {
						icon: 'plus',
						text: self.__('common.insertContent'),
						onAction() {
							self.$modal.show(self.preparedContentId);
						},
					});
				}
			};
			return {
				...this.init,
				setup: setup,
			};
		},

		renderedValue() {
			const render = (value) => {
				return this.renderPreparedContent(value, this.preparedContent);
			};
			let newValue = {};
			if (this.isMultilingual) {
				Object.keys(this.value).forEach((localeKey) => {
					newValue[localeKey] = render(this.value[localeKey]);
				});
			} else {
				newValue = render(this.value);
			}
			return newValue;
		},
	},
	methods: {
		closeInsertModal() {
			this.resetFocus();
		},
		fieldChanged(name, prop, newVal, localeKey) {
			this.$emit('change', name, prop, newVal, localeKey);
		},
		insert(text) {
			this.$refs.textarea.$refs.editor.editor.insertContent(text);
			this.$modal.hide(this.preparedContentId);
		},
		resetFocus() {
			if (this.resetFocusTo) {
				this.resetFocusTo.focus();
			}
		},
	},
};
</script>

<style lang="less">
@import '../../../styles/_import';

//
</style>
