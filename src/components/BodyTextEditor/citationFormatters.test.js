import {describe, it, expect} from 'vitest';
import CSL from 'citeproc';
import {
	createCslFormatter,
	neededCslLocales,
	resolveCslLocale,
} from './citationFormatters.js';

/** The least the processor accepts as a locale. */
const locale = (name, and) => `<?xml version="1.0" encoding="utf-8"?>
<locale xmlns="http://purl.org/net/xbiblio/csl" version="1.0" xml:lang="${name}">
  <style-options punctuation-in-quote="true"/>
  <date form="text"><date-part name="year"/></date>
  <date form="numeric"><date-part name="year"/></date>
  <terms>
    <term name="and">${and}</term>
    <term name="et-al">et al.</term>
    <term name="open-quote">“</term>
    <term name="close-quote">”</term>
    <term name="open-inner-quote">‘</term>
    <term name="close-inner-quote">’</term>
  </terms>
</locale>`;

const EN_US_LOCALE = locale('en-US', 'and');

/** A part of the CSL locale repository's locales.json. */
const LOCALE_INDEX = {
	'primary-dialects': {
		ca: 'ca-AD',
		de: 'de-DE',
		en: 'en-US',
		fr: 'fr-FR',
		id: 'id-ID',
		sr: 'sr-Latn-RS',
		zh: 'zh-CN',
	},
	'language-names': {
		'ca-AD': [],
		'de-AT': [],
		'de-DE': [],
		'en-GB': [],
		'en-US': [],
		'fr-CA': [],
		'fr-FR': [],
		'id-ID': [],
		'sr-Cyrl-RS': [],
		'sr-Latn-RS': [],
		'zh-CN': [],
		'zh-TW': [],
	},
};

/** A style that cites a title with capital letters, as English has them. */
const TITLE_CASE_STYLE = `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0">
  <info><title>Test title case</title><id>test-title-case</id><updated>2026-01-01T00:00:00+00:00</updated></info>
  <citation>
    <layout prefix="(" suffix=")">
      <text variable="title" text-case="title"/>
    </layout>
  </citation>
</style>`;

/** A style that names two authors with the word of the language. */
const AND_STYLE = `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0">
  <info><title>Test and</title><id>test-and</id><updated>2026-01-01T00:00:00+00:00</updated></info>
  <citation>
    <layout prefix="(" suffix=")">
      <names variable="author"><name form="short" and="text"/></names>
    </layout>
  </citation>
</style>`;

/** A small author-date style, sorted by author. */
const AUTHOR_DATE_STYLE = `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0">
  <info><title>Test author-date</title><id>test-author-date</id><updated>2026-01-01T00:00:00+00:00</updated></info>
  <macro name="author">
    <names variable="author">
      <name form="short" and="symbol" delimiter=", "/>
      <substitute><text variable="title" form="short"/></substitute>
    </names>
  </macro>
  <citation>
    <layout prefix="(" suffix=")" delimiter="; ">
      <group delimiter=", ">
        <text macro="author"/>
        <date variable="issued"><date-part name="year"/></date>
      </group>
    </layout>
  </citation>
  <bibliography>
    <sort><key macro="author"/></sort>
    <layout suffix=".">
      <group delimiter=". ">
        <names variable="author"><name name-as-sort-order="all" and="symbol"/></names>
        <date variable="issued"><date-part name="year"/></date>
        <text variable="title" font-style="italic"/>
      </group>
    </layout>
  </bibliography>
</style>`;

/** A small numbered style, listed in order of citation. */
const NUMERIC_STYLE = `<?xml version="1.0" encoding="utf-8"?>
<style xmlns="http://purl.org/net/xbiblio/csl" class="in-text" version="1.0">
  <info><title>Test numeric</title><id>test-numeric</id><updated>2026-01-01T00:00:00+00:00</updated></info>
  <citation collapse="citation-number">
    <sort><key variable="citation-number"/></sort>
    <layout prefix="[" suffix="]" delimiter=", ">
      <text variable="citation-number"/>
    </layout>
  </citation>
  <bibliography second-field-align="flush">
    <layout suffix=".">
      <text variable="citation-number" prefix="[" suffix="]"/>
      <text variable="title"/>
    </layout>
  </bibliography>
</style>`;

const references = [
	{
		id: '1',
		rawReference: 'Watson & Crick raw text',
		type: 'journal-article',
		title: 'Molecular structure',
		authors: [
			{givenName: 'James', familyName: 'Watson'},
			{givenName: 'Francis', familyName: 'Crick'},
		],
		date: '1953-04-25',
	},
	{
		id: '2',
		rawReference: 'Bornmann raw text',
		type: 'journal-article',
		title: 'Climate <policy> & research',
		authors: [{givenName: 'Lutz', familyName: 'Bornmann'}],
		date: '2022-09-22',
	},
	{
		id: '3',
		rawReference:
			'Willinsky, J. (2006). The access principle: The case for open access. MIT Press.',
	},
];

const createFormatter = (style) =>
	createCslFormatter({
		CSL,
		style,
		lang: 'en-US',
		locales: new Map([['en-US', EN_US_LOCALE]]),
		references,
	});

describe('CSL formatter', () => {
	it('gives citations the text of the style, as plain text', () => {
		const formatter = createFormatter(AUTHOR_DATE_STYLE);
		expect(formatter.labels([['1'], ['2', '1']])).toEqual([
			'(Watson & Crick, 1953)',
			'(Bornmann, 2022; Watson & Crick, 1953)',
		]);
	});

	it('lists the cited references in the order of the style, formatted', () => {
		const formatter = createFormatter(AUTHOR_DATE_STYLE);
		expect(formatter.bibliography([['1'], ['2']])).toEqual([
			{
				id: '2',
				html: 'Bornmann, Lutz. 2022. <i>Climate &#60;policy&#62; &#38; research</i>.',
				label: null,
				isUnstructured: false,
			},
			{
				id: '1',
				html: 'Watson, James &#38; Crick, Francis. 1953. <i>Molecular structure</i>.',
				label: null,
				isUnstructured: false,
			},
		]);
	});

	it('follows the document when the citations change', () => {
		const formatter = createFormatter(NUMERIC_STYLE);
		expect(formatter.labels([['1'], ['2']])).toEqual(['[1]', '[2]']);
		expect(formatter.labels([['2'], ['1']])).toEqual(['[1]', '[2]']);
		expect(
			formatter.bibliography([['2'], ['1']]).map((entry) => entry.id),
		).toEqual(['2', '1']);
		// Unchanged citations give the very same list.
		expect(formatter.bibliography([['2'], ['1']])).toBe(
			formatter.bibliography([['2'], ['1']]),
		);
	});

	it('cites a reference without structured data by the start of its text', () => {
		const formatter = createFormatter(AUTHOR_DATE_STYLE);
		expect(formatter.labels([['3']])).toEqual(['(Willinsky, J. (2006).…)']);
	});

	it('lists a reference without structured data as it was entered', () => {
		expect(createFormatter(AUTHOR_DATE_STYLE).bibliography([['3']])).toEqual([
			{id: '3', html: null, label: null, isUnstructured: true},
		]);
		// A numbered style still gives it its number.
		expect(createFormatter(NUMERIC_STYLE).bibliography([['1'], ['3']])).toEqual(
			[
				expect.objectContaining({id: '1', isUnstructured: false}),
				{id: '3', html: null, label: '[2]', isUnstructured: true},
			],
		);
	});

	it('marks a reference that no longer exists', () => {
		const formatter = createFormatter(AUTHOR_DATE_STYLE);
		expect(formatter.labels([['gone'], ['1', 'gone'], []])).toEqual([
			'[?]',
			'(Watson & Crick, 1953) [?]',
			'[?]',
		]);
		expect(formatter.bibliography([['gone'], ['1', 'gone']])).toEqual([
			expect.objectContaining({id: '1'}),
		]);
	});

	it('cites a reference once when a citation names it twice', () => {
		const formatter = createFormatter(NUMERIC_STYLE);
		expect(formatter.labels([['1', '1']])).toEqual(['[1]']);
	});

	it('lists the cited references a style leaves out as entered, last', () => {
		// The style lists only references with authors.
		const style = AUTHOR_DATE_STYLE.replace(
			/<bibliography>[\s\S]*<\/bibliography>/,
			`<bibliography>
    <layout>
      <choose><if variable="author"><text variable="title"/></if></choose>
    </layout>
  </bibliography>`,
		);
		expect(createFormatter(style).bibliography([['3'], ['1']])).toEqual([
			expect.objectContaining({id: '1', isUnstructured: false}),
			{id: '3', html: null, label: null, isUnstructured: true},
		]);
		// A style without a reference list leaves out all of them.
		expect(createFormatter(AND_STYLE).bibliography([['1'], ['3']])).toEqual([
			{id: '1', html: null, label: null, isUnstructured: false},
			{id: '3', html: null, label: null, isUnstructured: true},
		]);
	});
});

describe('CSL locale of a language', () => {
	it.each([
		['en', 'en-US'],
		['fr_CA', 'fr-CA'],
		['de', 'de-DE'],
		// A language the processor itself does not know.
		['id', 'id-ID'],
		['sr_Latn', 'sr-Latn-RS'],
		['sr_Cyrl', 'sr-Cyrl-RS'],
		['zh_Hans', 'zh-CN'],
		['zh_Hant', 'zh-TW'],
		// A region without a locale gets the main locale of the language.
		['fr_BE', 'fr-FR'],
		['ca@valencia', 'ca-AD'],
		// A language without a locale stays as it is.
		['ka', 'ka'],
		['uz_Latn', 'uz'],
	])('resolves %s to %s', (applicationLocale, cslLocale) => {
		expect(resolveCslLocale(applicationLocale, LOCALE_INDEX)).toBe(cslLocale);
	});

	it('names the locales to load for a style', () => {
		expect(neededCslLocales(CSL, AND_STYLE, 'en-US', LOCALE_INDEX)).toEqual([
			'en-US',
		]);
		expect(neededCslLocales(CSL, AND_STYLE, 'fr-CA', LOCALE_INDEX)).toEqual([
			'en-US',
			'fr-FR',
			'fr-CA',
		]);
		// The processor asks for "sr-RS" and "sr-Latn", which do not exist.
		expect(
			neededCslLocales(CSL, AND_STYLE, 'sr-Latn-RS', LOCALE_INDEX),
		).toEqual(['en-US', 'sr-Latn-RS']);
	});

	it.each([
		['id-ID', 'dan'],
		['sr-Latn-RS', 'i'],
	])('uses the terms of %s', (lang, and) => {
		const formatter = createCslFormatter({
			CSL,
			style: AND_STYLE,
			lang,
			locales: new Map([
				['en-US', EN_US_LOCALE],
				[lang, locale(lang, and)],
			]),
			references,
		});
		expect(formatter.labels([['1']])).toEqual([`(Watson ${and} Crick)`]);
	});

	it('leaves the titles of a language without a locale as they are', () => {
		const label = (lang) =>
			createCslFormatter({
				CSL,
				style: TITLE_CASE_STYLE,
				lang,
				locales: new Map([['en-US', EN_US_LOCALE]]),
				references,
			}).labels([['1']]);
		expect(neededCslLocales(CSL, TITLE_CASE_STYLE, 'ka', LOCALE_INDEX)).toEqual(
			['en-US'],
		);
		expect(label('en-US')).toEqual(['(Molecular Structure)']);
		expect(label('ka')).toEqual(['(Molecular structure)']);
	});
});
