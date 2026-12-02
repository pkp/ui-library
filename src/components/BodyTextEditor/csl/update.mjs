/**
 * Downloads the CSL files kept in this folder from the official Citation
 * Style Language repositories: the citation styles the body-text editor
 * offers (see ../citationStyles.js) and every locale.
 *
 * It is not part of any build. Run it from lib/ui-library after changing a
 * version below or the list of styles:
 * `node src/components/BodyTextEditor/csl/update.mjs`
 */
import {mkdir, readdir, rm, writeFile} from 'node:fs/promises';
import {CITATION_STYLES} from '../citationStyles.js';

/** Release tags of github.com/citation-style-language/styles and /locales. */
const STYLES_VERSION = 'v1.0.30';
const LOCALES_VERSION = 'v0.0.107';

const SOURCE = 'https://raw.githubusercontent.com/citation-style-language';
const HERE = new URL('.', import.meta.url);

async function download(url) {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	return response.text();
}

/**
 * Replace the files of a folder with freshly downloaded ones.
 *
 * @param {object[]} files Each `{name, url}`, or `{name, content}` for a
 *   file already downloaded.
 */
async function refresh(folder, files) {
	const downloaded = await Promise.all(
		files.map(async ({name, url, content}) => ({
			name,
			content: content ?? (await download(url)),
		})),
	);
	const directory = new URL(`${folder}/`, HERE);
	await mkdir(directory, {recursive: true});
	for (const name of await readdir(directory)) {
		await rm(new URL(name, directory));
	}
	for (const {name, content} of downloaded) {
		await writeFile(new URL(name, directory), content);
	}
	console.log(`${folder}: ${downloaded.length} files`);
}

// The repository renames a style now and then, and lists the former names.
const renamedStyles = JSON.parse(
	await download(`${SOURCE}/styles/${STYLES_VERSION}/renamed-styles.json`),
);
for (const {id} of CITATION_STYLES) {
	if (renamedStyles[id]) {
		throw new Error(
			`The style "${id}" is now called "${renamedStyles[id]}". Rename it in citationStyles.js; documents stored with the former name need it mapped to the new one.`,
		);
	}
}
await refresh(
	'styles',
	CITATION_STYLES.map(({id}) => ({
		name: `${id}.csl`,
		url: `${SOURCE}/styles/${STYLES_VERSION}/${id}.csl`,
	})),
);

// The repository lists its locales in locales.json, which the editor reads
// too, to pick the locale of a language (see resolveCslLocale).
const index = await download(
	`${SOURCE}/locales/${LOCALES_VERSION}/locales.json`,
);
await refresh('locales', [
	{name: 'locales.json', content: index},
	...Object.keys(JSON.parse(index)['language-names']).map((code) => ({
		name: `locales-${code}.xml`,
		url: `${SOURCE}/locales/${LOCALES_VERSION}/locales-${code}.xml`,
	})),
]);
