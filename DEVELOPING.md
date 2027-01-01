# Developing

`nix develop` gives Node and pnpm. Without Nix, install [Node](https://nodejs.org/) (the version in `.node-version`) and [pnpm](https://pnpm.io/installation). In both cases, install [SuperCollider](https://supercollider.github.io/downloads), with `sclang` on the PATH: it compiles the sounds in `synthdefs/`.

These are the shared commands. `just test` needs podman.

| Command                | What it does                                                                 |
| ---------------------- | ---------------------------------------------------------------------------- |
| `just check`           | Fast: the tests that need no browser                                         |
| `just test`            | The complete CI job, in the same container image as CI                       |
| `just lint`            | actionlint, Prettier, ESLint and the types. `just lint correct` also formats |
| `just build`           | Makes the site in `build/`, for `/bongo/`                                    |
| `just release <x.y.z>` | Makes the tag of a version, after checks of the version and `CHANGELOG.md`   |

These are the commands behind them:

| Command             | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `pnpm install`      | Gets the packages                                                       |
| `pnpm dev`          | Starts the site for development                                         |
| `pnpm build`        | Makes the site in `build/`                                              |
| `pnpm check`        | Checks the types and the accessibility warnings of Svelte               |
| `pnpm lint`         | Checks the format and the code rules                                    |
| `pnpm test`         | Runs the tests that need no browser                                     |
| `pnpm test:browser` | Runs the tests in all browsers, without sound in the room               |
| `pnpm screens`      | Takes pictures of the most important states, for a computer and a phone |

`pnpm test:browser` tests the built site at `/bongo/`, the same as GitHub Pages. Build it first with `BASE_PATH=/bongo pnpm build`. Firefox needs `libpulse` and a sound server; without them its audio clock stands still and the sound tests fail.

The browser tests have four projects: `chromium` and `firefox` for a computer, and `android` and `iphone` for a phone. `iphone` uses WebKit, the engine of Safari. It is not a real iPhone, so try a real one before a release. To run one project, add `--project=iphone`.

`tests/misuse.spec.ts` and `src/lib/sound/misuse.test.ts` have the things that users do and that the interface does not expect. Each test tells what must happen. For a problem that you cannot correct now, use `test.fails` (Vitest) or `test.fail` (Playwright). Such a test tells you when the problem is gone.

`pnpm screens` puts its pictures in `test-results/screens/`, or in a folder that you name. Take them before and after a change in the interface, and compare. The two `sheet-` pictures show all states at once. It starts the site itself, so it needs no build.

Colors, text sizes, spaces, corners and strokes are in `src/tokens.css`. The lint finds other values in the components. [Look](docs/design-rules.md#look) tells what each of them means.

Interface text goes in `messages/da.json` and `messages/en.json`, never in the code. The lint finds text in the markup.

## Features that are off

Some features are in the site, but not ready for everyone. An address switches a feature on. The browser does not remember it, so the normal address always gives the normal Bongo.

| Feature                            | On              |
| ---------------------------------- | --------------- |
| Record a sound with the microphone | `?recording=on` |

The recordings and the sound files of a person stay in their browser. Code that saves or shares a patch must not include them unless the person chooses it.

## Links to a patch

`src/lib/patch/share.ts` puts a complete patch into a link, after `#p=`. It is JSON, compressed and then written with letters that an address can have. A browser does not send the part after the `#`, so no server sees the patch.

- A link can be years old, so the rules for an old patch also apply to links. See `FORMAT` in `src/lib/patch/patch.ts`.
- A new field of the patch must also go into `sharedPart`. If a person can write text in it, it must go into `writtenTexts`, which fills the list in the share window.
- The names of own sounds do not go into the link. The line gets the name `own_not-shared`.

## CI and publishing

`scripts/ci.sh` builds the site and runs all checks. The workflow `.github/workflows/deploy.yml` runs it for each pull request and for each push to `main`. A push to `main` then publishes the same build on GitHub Pages.

`just test` runs the same script on your computer, in the same container image.

## Releases

The site always shows the newest `main`. A tag marks a milestone. To make one, set the version in `package.json`, move the lines under `## [Unreleased]` in `CHANGELOG.md` to a section for the version, and merge that. Then run `just release <x.y.z>` on `main`, and push the tag.

## Languages

Danish is what people see first, and what they see when a text has no translation. English is the source for translators. The words of the recipes are English in all languages.

To add a language, add `messages/<code>.json`, and add the code to `locales` in `project.inlang/settings.json`. The text `language_name` is the name of the language in that language. Leave out a text that has no translation yet: an empty text gives an empty button, and the tests stop it.

The files work with [Weblate](https://weblate.org/). These settings of the component keep the format of the files:

| Setting                        | Value              |
| ------------------------------ | ------------------ |
| File format                    | JSON file          |
| File mask                      | `messages/*.json`  |
| Monolingual base language file | `messages/en.json` |
| Template for new translations  | `messages/en.json` |
| Source language                | English            |
| JSON indentation               | 1, with tabs       |
| Add-on "Cleanup blank strings" | On                 |
