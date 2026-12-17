import {describe, test, expect, beforeEach, vi} from 'vitest';
import {setActivePinia, createPinia} from 'pinia';

import {useModalStore} from './modalStore';

global.pkp = global.pkp || {};

describe('modalStore data changes', () => {
	let modalStore;

	beforeEach(() => {
		setActivePinia(createPinia());
		modalStore = useModalStore();
	});

	function openModal() {
		const onClose = vi.fn();
		modalStore.openSideModal('TestModal', {}, {onClose});

		return {onClose};
	}

	function getModalId(level) {
		return modalStore[`sideModal${level}`].modalId;
	}

	test('closing without changes does not reload, whatever the caller passes', async () => {
		const {onClose} = openModal();

		await modalStore.closeSideModalById(false, getModalId(1), {
			dataChanged: true,
		});

		expect(onClose).toHaveBeenCalledWith({dataChanged: false});
	});

	test('closing after a change reloads and keeps legacy dataChanged payloads', async () => {
		const {onClose} = openModal();

		modalStore.markModalDataChanged(1);
		await modalStore.closeSideModalById(false, getModalId(1), {
			dataChanged: [42],
		});

		expect(onClose).toHaveBeenCalledWith({dataChanged: [42]});
	});

	test('a change in a nested modal is a change in its parent', async () => {
		const {onClose: onParentClose} = openModal();
		openModal();

		modalStore.markModalDataChanged(2);
		await modalStore.closeSideModalById(false, getModalId(2));
		await modalStore.closeSideModalById(false, getModalId(1));

		expect(onParentClose).toHaveBeenCalledWith({dataChanged: true});
	});

	test('a slow reload does not keep the closed modal around', async () => {
		let finishReload;
		const onClose = vi.fn(
			() => new Promise((resolve) => (finishReload = resolve)),
		);
		modalStore.openSideModal('TestModal', {}, {onClose});
		modalStore.markModalDataChanged(1);

		const closing = modalStore.closeSideModalById(false, getModalId(1));
		await new Promise((resolve) => setTimeout(resolve, 500));

		expect(modalStore.sideModal1).toBeNull();

		finishReload();
		await closing;
	});
});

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
