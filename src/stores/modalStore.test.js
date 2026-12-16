import {describe, test, expect, beforeEach} from 'vitest';
import {setActivePinia, createPinia} from 'pinia';

import {useModalStore} from './modalStore';

global.pkp = global.pkp || {};

describe('modalStore dialog', () => {
	let modalStore;

	beforeEach(() => {
		setActivePinia(createPinia());
		modalStore = useModalStore();
	});

	test('each opened dialog gets its own id', () => {
		modalStore.openDialog({name: 'first'});
		const firstDialogId = modalStore.dialogId;

		modalStore.openDialog({name: 'second'});

		expect(firstDialogId).not.toBe(null);
		expect(modalStore.dialogId).not.toBe(firstDialogId);
	});

	test('a dialog closes itself while it is the opened one', () => {
		modalStore.openDialog({name: 'confirmation'});

		modalStore.closeDialog(true, modalStore.dialogId);

		expect(modalStore.dialogOpened).toBe(false);
		expect(modalStore.dialogProps).toEqual({});
		expect(modalStore.dialogId).toBe(null);
	});

	test('a replaced dialog does not close the dialog that replaced it', () => {
		// A confirmation starts a request, the failed request opens an error
		// dialog, and then the confirmation closes itself.
		modalStore.openDialog({name: 'confirmation'});
		const confirmationDialogId = modalStore.dialogId;
		modalStore.openDialog({name: 'ajaxError'});

		modalStore.closeDialog(true, confirmationDialogId);

		expect(modalStore.dialogOpened).toBe(true);
		expect(modalStore.dialogProps.name).toBe('ajaxError');
	});

	test('a closed dialog does not close a dialog opened later', () => {
		modalStore.openDialog({name: 'confirmation'});
		const confirmationDialogId = modalStore.dialogId;
		modalStore.closeDialog();
		modalStore.openDialog({name: 'ajaxError'});

		modalStore.closeDialog(true, confirmationDialogId);

		expect(modalStore.dialogOpened).toBe(true);
		expect(modalStore.dialogProps.name).toBe('ajaxError');
	});

	test('closeDialog without an id closes the opened dialog, whichever it is', () => {
		modalStore.openDialog({name: 'confirmation'});
		modalStore.openDialog({name: 'ajaxError'});

		modalStore.closeDialog();

		expect(modalStore.dialogOpened).toBe(false);
	});
});
