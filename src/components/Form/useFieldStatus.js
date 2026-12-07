import {computed, inject, useId} from 'vue';

/**
 * The required state and the errors of a form field which holds a list of items
 *
 * For fields that do not extend FieldBase, such as FieldAffiliations and FieldCreditRoles.
 *
 * @param {Object} props The props of the field: `name`, `isRequired` and `allErrors`
 */
export function useFieldStatus(props) {
	/**
	 * Provided by the Form. It evaluates a condition, such as
	 * `['contributorType', ['PERSON']]`, against the current values of the form.
	 */
	const requireWhen = inject('requireWhen', null);

	/** Is a value for this field currently required? */
	const isRequiredNow = computed(() =>
		requireWhen ? !!requireWhen(props.isRequired) : props.isRequired === true,
	);

	/**
	 * Errors for the field as a whole, such as "This field is required."
	 *
	 * These are strings. Errors for the items of the field are objects
	 * keyed by the index of the item, and are shown with the item.
	 */
	const fieldErrors = computed(() => {
		const errors = props.allErrors?.[props.name];
		return Array.isArray(errors)
			? errors.filter((error) => typeof error === 'string')
			: [];
	});

	/** The id of the element with the errors, for aria-describedby */
	const errorId = useId();

	return {isRequiredNow, fieldErrors, errorId};
}
