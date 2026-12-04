import {t} from '@/utils/i18n';

/**
 * Convert PHP's upload_max_filesize (e.g. "50M", "2G", "1024K") to whole MB.
 * Falls back to 2 MB if the value is unavailable or invalid.
 */
function getMaxFilesizeMB() {
	const match = String(globalThis.pkp?.const?.UPLOAD_MAX_FILESIZE ?? '')
		.trim()
		.match(/^(\d+)\s*([kmg]?)b?$/i);
	if (!match) {
		return 2;
	}
	const value = parseInt(match[1], 10);
	const mb = {
		'': value / (1024 * 1024),
		k: value / 1024,
		m: value,
		g: value * 1024,
	}[match[2].toLowerCase()];
	return Math.max(Math.floor(mb), 1);
}

const defaultDropzoneOptions = {
	url: '',
	dropzoneDictDefaultMessage: t('form.dropzone.dictDefaultMessage'),
	dropzoneDictFallbackMessage: t('form.dropzone.dictFallbackMessage'),
	dropzoneDictFallbackText: t('form.dropzone.dictFallbackText'),
	dropzoneDictFileTooBig: t('form.dropzone.dictFileTooBig'),
	dropzoneDictInvalidFileType: t('form.dropzone.dictInvalidFileType'),
	dropzoneDictResponseError: t('form.dropzone.dictResponseError'),
	dropzoneDictCancelUpload: t('form.dropzone.dictCancelUpload'),
	dropzoneDictUploadCanceled: t('form.dropzone.dictUploadCanceled'),
	dropzoneDictCancelUploadConfirmation: t(
		'form.dropzone.dictCancelUploadConfirmation',
	),
	dropzoneDictRemoveFile: t('form.dropzone.dictRemoveFile'),
	dropzoneDictMaxFilesExceeded: t('form.dropzone.dictMaxFilesExceeded'),
};

export function createDropzoneOptions(overrides = {}) {
	return {
		maxFilesize: getMaxFilesizeMB(),
		...defaultDropzoneOptions,
		...overrides,
	};
}
