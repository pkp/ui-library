/**
 * Prepares the package-lock.json of an application (OJS, OMP or OPS) from
 * ui-library's package-lock.json, which is the source of truth for the
 * installed versions.
 *
 * Run it from the application's root through `npm run sync-lock`. That script
 * then runs `npm install --package-lock-only`, which adds the workspace
 * entries and drops what is no longer needed.
 *
 * Every package ui-library's lockfile has is taken from it. An application
 * can have other npm workspaces with dependencies of their own, such as a
 * theme. The packages only they need are kept at the versions the
 * application's lockfile already has, so that syncing does not update them.
 */
const fs = require('fs');
const path = require('path');

const uiLockPath = path.join(__dirname, '..', 'package-lock.json');
const appLockPath = path.resolve('package-lock.json');

if (path.resolve(uiLockPath) === appLockPath) {
	throw new Error("Run this from the application's root: npm run sync-lock");
}

const lock = JSON.parse(fs.readFileSync(uiLockPath, 'utf8'));
const uiLocations = new Set(Object.keys(lock.packages));

if (fs.existsSync(appLockPath)) {
	const appPackages = JSON.parse(fs.readFileSync(appLockPath, 'utf8')).packages;

	for (const [location, entry] of Object.entries(appPackages || {})) {
		// The outermost package this entry is installed under, for example
		// `node_modules/postcss` for `node_modules/postcss/node_modules/nanoid`
		const match = location.match(/^.*?node_modules\/(?:@[^/]+\/)?[^/]+/);
		const outermost = match ? match[0] : location;

		// Keep it only if ui-library's lockfile says nothing about that package
		if (location !== '' && !uiLocations.has(outermost)) {
			lock.packages[location] = entry;
		}
	}
}

fs.writeFileSync(appLockPath, JSON.stringify(lock, null, 2) + '\n');
