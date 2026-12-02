/**
 * Loads what a CSL citation style needs: the citation processor
 * (citeproc-js), the style's CSL file and the CSL locale files with the
 * terms of a language. The styles and locales are kept in ./csl. All are
 * copied to js/build at build time, like the other files the editor fetches
 * on demand, and are fetched on first use and then kept.
 */
import {useUrl} from '@/composables/useUrl';

let citeprocPromise = null;

/**
 * Load the citation processor. It is a separate file that the browser
 * fetches on first use, so it adds nothing to the page's own script.
 *
 * @returns {Promise<object>} citeproc-js, known as `CSL`.
 */
export function loadCiteProc() {
	if (!citeprocPromise) {
		const {assetUrl} = useUrl('js/build/citeproc/citeproc.js');
		citeprocPromise = import(/* @vite-ignore */ assetUrl.value)
			.then((module) => module.default)
			.catch((error) => {
				citeprocPromise = null;
				throw error;
			});
	}
	return citeprocPromise;
}

const filePromises = new Map();

/**
 * Load a style's CSL file.
 *
 * @returns {Promise<string>} The style as XML.
 */
export function loadCslStyle(styleId) {
	return loadFile(`js/build/citation-styles/${styleId}.csl`);
}

/**
 * Load the list of CSL locales there are: the locales.json of the CSL
 * locale repository.
 *
 * @returns {Promise<object>}
 */
export function loadCslLocaleIndex() {
	return loadFile('js/build/citation-locales/locales.json').then(JSON.parse);
}

/**
 * Load CSL locales, e.g. `['en-US', 'fr-FR', 'fr-CA']`.
 *
 * @returns {Promise<Map<string, string>>} Each locale as XML, by name.
 */
export async function loadCslLocales(names) {
	const locales = await Promise.all(
		names.map((name) =>
			loadFile(`js/build/citation-locales/locales-${name}.xml`),
		),
	);
	return new Map(names.map((name, index) => [name, locales[index]]));
}

/** Fetch a text file once; a failed fetch is tried again on the next call. */
function loadFile(path) {
	if (!filePromises.has(path)) {
		const {assetUrl} = useUrl(path);
		filePromises.set(
			path,
			fetch(assetUrl.value)
				.then((response) => {
					if (!response.ok) {
						throw new Error(`Failed to load ${path}: HTTP ${response.status}`);
					}
					return response.text();
				})
				.catch((error) => {
					filePromises.delete(path);
					throw error;
				}),
		);
	}
	return filePromises.get(path);
}
