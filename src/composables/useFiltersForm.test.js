import {describe, test, expect} from 'vitest';
import {useFiltersForm} from './useFiltersForm';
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
		value,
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
