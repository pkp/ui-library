import {useLocalize} from '@/composables/useLocalize';
import {useLegacyGridUrl} from '@/composables/useLegacyGridUrl';
import {useModal} from '@/composables/useModal';
import {useFetch, getCSRFToken} from '@/composables/useFetch';
import {useUrl} from '@/composables/useUrl';
export const Actions = {
	GALLEY_LIST: 'galleyList',
	GALLEY_ADD: 'galleyAdd',
	GALLEY_EDIT: 'galleyEdit',
	GALLEY_VIEW: 'galleyView',
	GALLEY_CHANGE_FILE: 'galleyChangeFile',
	GALLEY_DELETE: 'galleyDelete',
	GALLEY_SORT: 'galleySort',
	GALLEY_MORE_INFO: 'galleyMoreInfo',
};

export function useGalleyManagerActions({galleyGridComponent}) {
	const {t} = useLocalize();

	function galleyAdd({submission, publication}, finishedCallback) {
		const {openLegacyModal} = useLegacyGridUrl({
			component: galleyGridComponent,
			op: 'addGalley',
			params: {
				submissionId: submission.id,
				publicationId: publication.id,
			},
		});

		openLegacyModal({title: t('submission.layout.newGalley')}, (closeData) =>
			openUploadWizardIfNeeded(
				{submission, publication, closeData},
				finishedCallback,
			),
		);
	}

	/**
	 * Prompt for the galley file once the galley form is saved, unless the
	 * galley is hosted elsewhere or already has a file of its own.
	 */
	async function openUploadWizardIfNeeded(
		{submission, publication, closeData},
		finishedCallback,
	) {
		// The legacy modal reports the galley id as a string
		const galleyId = Number(closeData?.dataChanged?.[0]);
		const galley = galleyId
			? await fetchGalley({submission, publication, galleyId})
			: null;

		if (!galley || galley.urlRemote || galley.submissionFileId) {
			finishedCallback(closeData);
			return;
		}

		// The wizard closes with no changes of its own, which would hide the save
		galleyChangeFile({submission, publication, galley}, () =>
			finishedCallback(),
		);
	}

	async function fetchGalley({submission, publication, galleyId}) {
		const {apiUrl} = useUrl(
			`submissions/${submission.id}/publications/${publication.id}`,
		);
		const {fetch, data, isSuccess} = useFetch(apiUrl);
		await fetch();

		if (!isSuccess.value) {
			return null;
		}

		return data.value?.galleys?.find((galley) => galley.id === galleyId);
	}

	function galleyChangeFile({galley, submission}, finishedCallback) {
		const params = {
			fileStage: pkp.const.SUBMISSION_FILE_PROOF,
			assocType: pkp.const.ASSOC_TYPE_REPRESENTATION,
			assocId: galley.id,
			submissionId: submission.id,
			stageId: pkp.const.WORKFLOW_STAGE_ID_PRODUCTION,
			// is not used anymore, but its still required, passing anything works fine for now
			uploaderRoles: pkp.const.ROLE_ID_REVIEWER,
		};

		// If galley already has a file, treat upload as a revision
		if (galley.submissionFileId) {
			params.revisedFileId = galley.submissionFileId;
			params.revisionOnly = true;
		}

		const {openLegacyModal} = useLegacyGridUrl({
			component: 'wizard.fileUpload.FileUploadWizardHandler',
			op: 'startWizard',
			params,
		});

		openLegacyModal({title: t('submission.upload.proof')}, finishedCallback);
	}

	function galleyEdit({submission, publication, galley}, finishedCallback) {
		const {openLegacyModal} = useLegacyGridUrl({
			component: galleyGridComponent,
			op: 'editGalley',
			params: {
				submissionId: submission.id,
				publicationId: publication.id,
				representationId: galley.id,
			},
		});

		openLegacyModal({title: t('submission.upload.proof')}, (closeData) =>
			openUploadWizardIfNeeded(
				{submission, publication, closeData},
				finishedCallback,
			),
		);
	}

	function galleyView({submission, publication, galley}, finishedCallback) {
		const {openLegacyModal} = useLegacyGridUrl({
			component: galleyGridComponent,
			op: 'editGalley',
			params: {
				submissionId: submission.id,
				publicationId: publication.id,
				representationId: galley.id,
			},
		});

		openLegacyModal(
			{title: t('submission.layout.viewGalley')},
			finishedCallback,
		);
	}

	function galleyDelete({submission, publication, galley}, finishedCallback) {
		const {openDialog, openDialogNetworkError} = useModal();
		openDialog({
			actions: [
				{
					label: t('common.ok'),
					isWarnable: true,
					callback: async (close) => {
						// http://localhost:7002/index.php/publicknowledge/$$$call$$$/grid/article-galleys/article-galley-grid/delete-galley
						// ?submissionId=17&publicationId=22&representationId=9
						const {url} = useLegacyGridUrl({
							component: galleyGridComponent,
							op: 'deleteGalley',
							params: {
								submissionId: submission.id,
								publicationId: publication.id,
								representationId: galley.id,
							},
						});
						const formData = new FormData();
						formData.append('csrfToken', getCSRFToken());

						const {fetch, data} = useFetch(url, {
							method: 'POST',
							body: formData,
						});
						await fetch();
						close();
						finishedCallback();

						if (data.value.status !== true) {
							openDialogNetworkError();
						}
					},
				},
				{
					label: t('common.cancel'),
					callback: (close) => {
						close();
						finishedCallback();
					},
				},
			],
			title: t('common.delete'),
			message: t('common.confirmDelete'),
			modalStyle: 'negative',
		});
	}

	function galleyMoreInfo({galley, submission}, finishedCallback) {
		const {openLegacyModal} = useLegacyGridUrl({
			component: 'informationCenter.FileInformationCenterHandler',
			op: 'viewInformationCenter',
			params: {
				submissionFileId: galley.submissionFileId,
				submissionId: submission.id,
				stageId: pkp.const.WORKFLOW_STAGE_ID_PRODUCTION,
			},
		});

		openLegacyModal(
			{
				title: `${t('informationCenter.informationCenter')}: ${galley.label}`,
			},
			finishedCallback,
		);
	}

	return {
		galleyChangeFile,
		galleyAdd,
		galleyEdit,
		galleyView,
		galleyDelete,
		galleyMoreInfo,
	};
}
