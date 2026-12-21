import {describe, test, expect} from 'vitest';
import {
	useFiltersForm,
	limitDateRange,
	restoreDateLimits,
} from './useFiltersForm';
import {FormMock} from './useForm.mocks.js';

global.pkp = {
	context: {
		currentLocale: 'en',
		dateFormatShort: 'M j, Y',
		timeZone: 'Pacific/Honolulu',
	},
};

function getDateField(name, value) {
	return {
		name,
		component: 'field-date',
		label: name,
		groupId: 'default',
		isMultilingual: false,
		max: 'today',
		value,
	};
}

function getDateForm(startValue, endValue) {
	return {
		...FormMock,
		fields: [
			getDateField('dateSubmittedStart', startValue),
			getDateField('dateSubmittedEnd', endValue),
		],
	};
}

describe('filtersFormList', () => {
	test('lists date fields with a value and skips empty ones', () => {
		const {filtersFormList} = useFiltersForm({
			...FormMock,
			fields: [
				getDateField('dateSubmittedStart', '2026-02-01'),
				getDateField('dateSubmittedEnd', ''),
			],
		});

		expect(filtersFormList.value).toEqual([
			{
				name: 'dateSubmittedStart',
				fieldLabel: 'dateSubmittedStart',
				value: '2026-02-01',
				label: 'Feb 1, 2026',
			},
		]);
	});

	test('lists nothing when no date is set', () => {
		const {filtersFormList} = useFiltersForm({
			...FormMock,
			fields: [
				getDateField('dateSubmittedStart', null),
				getDateField('dateSubmittedEnd', ''),
			],
		});

		expect(filtersFormList.value).toEqual([]);
	});
});

describe('limitDateRange', () => {
	test('keeps the limits while no date is set', () => {
		const form = getDateForm('', '');
		expect(
			limitDateRange(form, 'dateSubmittedStart', 'dateSubmittedEnd'),
		).toEqual(form);
	});

	test('limits each date by the other', () => {
		const [start, end] = limitDateRange(
			getDateForm('2026-02-01', '2026-02-28'),
			'dateSubmittedStart',
			'dateSubmittedEnd',
		).fields;

		expect([start.min, start.max]).toEqual([undefined, '2026-02-28']);
		expect([end.min, end.max]).toEqual(['2026-02-01', 'today']);
	});

	test('limits the end when only the start is set', () => {
		const [start, end] = limitDateRange(
			getDateForm('2026-02-01', ''),
			'dateSubmittedStart',
			'dateSubmittedEnd',
		).fields;

		expect(start.max).toBe('today');
		expect(end.min).toBe('2026-02-01');
	});

	test('does not change the form', () => {
		const form = getDateForm('2026-02-01', '2026-02-28');
		limitDateRange(form, 'dateSubmittedStart', 'dateSubmittedEnd');
		expect(form).toEqual(getDateForm('2026-02-01', '2026-02-28'));
	});

	test('returns the form when a field is missing', () => {
		const form = {...FormMock, fields: [getDateField('other', '')]};
		expect(limitDateRange(form, 'dateSubmittedStart', 'dateSubmittedEnd')).toBe(
			form,
		);
	});
});

describe('restoreDateLimits', () => {
	test('keeps the date fields of the form, with the new values', () => {
		const form = getDateForm('2026-02-01', '');
		const limited = limitDateRange(
			getDateForm('2026-02-01', '2026-02-28'),
			'dateSubmittedStart',
			'dateSubmittedEnd',
		);

		const {fields} = restoreDateLimits({fields: limited.fields}, form);

		expect(fields[0]).toBe(form.fields[0]);
		expect(fields[1]).toBe(form.fields[1]);
		expect(fields).toEqual(getDateForm('2026-02-01', '2026-02-28').fields);
	});

	test('clearing the filters still clears a changed date', () => {
		const {filtersForm, updateFiltersForm, clearFiltersForm} = useFiltersForm(
			getDateForm('', ''),
		);
		const limited = limitDateRange(
			filtersForm.value,
			'dateSubmittedStart',
			'dateSubmittedEnd',
		);
		const changedFields = limited.fields.map((field) => ({
			...field,
			value: field.name === 'dateSubmittedEnd' ? '2026-02-28' : field.value,
		}));

		updateFiltersForm(
			restoreDateLimits({fields: changedFields}, filtersForm.value),
		);
		expect(filtersForm.value.fields[1].value).toBe('2026-02-28');

		clearFiltersForm();
		expect(filtersForm.value.fields[1].value).toBeFalsy();
	});

	test('returns changes without fields unchanged', () => {
		const data = {errors: {}};
		expect(restoreDateLimits(data, getDateForm('', ''))).toBe(data);
	});
});
