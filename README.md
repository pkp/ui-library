# PKP UI Library

A design pattern and component library for Public Knowledge Project's applications [Open Journal Systems](https://pkp.sfu.ca/ojs/) and [Open Monograph Press](https://pkp.sfu.ca/omp/).

## About

This library contains design patterns implemented or planned for the Public Knowledge Project's applications [Open Journal Systems](https://pkp.sfu.ca/ojs/) and [Open Monograph Press](https://pkp.sfu.ca/omp/).

This library can also be run locally to provide a style guide, component documentation, and a sandbox environment for component development and testing.

## Usage

This library is intended to be included and used within PKP's applications. If you would like to run the style guide and component documentation locally, follow these steps.

```bash
# install dependencies
npm install

# serve with hot reload at localhost:6006
npm run storybook
```

## Dependencies

This library's `package.json` is the single list of npm dependencies for OJS, OMP and OPS. The applications include it as an [npm workspace](https://docs.npmjs.com/cli/using-npm/workspaces) and declare no dependencies of their own. Running `npm install` in an application installs everything into a single `node_modules` in the application's root.

This library's `package-lock.json` is the source of truth for the installed versions. Each application's `package-lock.json` is generated from it.

A theme or plugin that is itself an npm workspace of an application, such as the Eidos theme in OJS, keeps its own list of dependencies. The packages only it needs are in the application's `package-lock.json` only, and `npm run sync-lock` leaves their versions as they are.

### Updating a dependency

A dependency change is made once, in ui-library, and then brought to OJS, OMP and OPS. That is one pull request here and one in each application. The steps below are run in a checkout of one of the applications, where ui-library is the `lib/ui-library` folder.

1. **Change the dependency in ui-library.** In the `lib/ui-library` folder, run one of:

   ```bash
   # add a package, or move one to a version of your choice
   npm install <package>@<version> --package-lock-only --workspaces=false

   # move a package to the newest version its range in package.json allows;
   # this also works for a package that is not in package.json,
   # because it is a dependency of another package
   npm update <package> --package-lock-only --workspaces=false

   # remove a package
   npm uninstall <package> --package-lock-only --workspaces=false
   ```

   These commands change only ui-library's `package.json` and `package-lock.json`. Both flags are needed:

   - Without `--workspaces=false`, npm would update the application's lockfile instead of ui-library's.
   - Without `--package-lock-only`, npm would create a separate `node_modules` in `lib/ui-library`.

2. **Bring the change to the application and try it.** In the application's root folder:

   ```bash
   # take the versions from ui-library's package-lock.json into the application's
   npm run sync-lock
   # install them
   npm install
   # show which version is installed, and what needs it
   npm ls <package>
   npm run build
   ```

3. **Open the ui-library pull request.** Commit `package.json` and `package-lock.json` in `lib/ui-library` and push them.

4. **Open a pull request in each application** (OJS, OMP and OPS). In the application you worked in, step 2 has already produced the lockfile. In the other two:

   1. Update the `lib/ui-library` submodule to the commit from step 3.
   2. Run `npm run sync-lock`. It only writes `package-lock.json`, so it needs no `npm install` before it.

   In all three, commit the `lib/ui-library` submodule pointer and `package-lock.json` together. If the submodule moves to a commit that changed `package.json` and the lockfile stays behind, `npm ci` stops with "package.json and package-lock.json are not in sync".

For example, to move primevue to 4.5.0 and try it in OJS:

```bash
cd lib/ui-library
npm install primevue@4.5.0 --package-lock-only --workspaces=false
cd ../..
npm run sync-lock
npm install
npm run build
```

In a standalone ui-library checkout, step 1 is a plain `npm install <package>@<version>`, `npm update <package>` or `npm uninstall <package>`.

### Dependencies of a theme or plugin

A theme or plugin that is an npm workspace of an application has its own `package.json`. Its dependencies are changed from the application's root folder, with the name of the workspace. For the Eidos theme in OJS:

```bash
npm install <package>@<version> -w eidos
npm update <package> -w eidos
```

Only that `package.json` and the application's `package-lock.json` change, so this is a pull request in the application alone.

### What to avoid

- Never run `npm install <package>` in an application's root folder without `-w`. It would add the dependency to the application's `package.json` instead of ui-library's.
- Do not edit an application's `package-lock.json` in any other way than `npm run sync-lock` for the packages ui-library has. The next `npm run sync-lock` would undo it.
- To regenerate ui-library's `package-lock.json` from scratch, use npm 10.9 or newer. npm 10.8 (bundled with Node 20) crashes with `Cannot read properties of null (reading 'edgesOut')` on this dependency tree.

## Links

- [Latest storybook build](https://main--6555d3db80418bb1681b8b17.chromatic.com/)
- [Latest snapshots](https://www.chromatic.com/library?appId=6555d3db80418bb1681b8b17&branch=main) captured via Chromatic service for visual testing of our components and pages

## Issues

Please file any development issues or questions with the [pkp/pkp-lib](https://github.com/pkp/pkp-lib) repository.

## Thanks

<a href="https://www.chromatic.com/"><img src="https://user-images.githubusercontent.com/321738/84662277-e3db4f80-af1b-11ea-88f5-91d67a5e59f6.png" width="153" height="30" alt="Chromatic" /></a>

Thanks to [Chromatic](https://www.chromatic.com/) for providing the visual testing platform that helps us review UI changes and catch visual regressions.
