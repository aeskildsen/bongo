# Developing

`nix develop` gives Node and pnpm. `sclang` (SuperCollider) must be on the PATH: it compiles the sounds in `synthdefs/`.

| Command             | What it does                                              |
| ------------------- | --------------------------------------------------------- |
| `pnpm install`      | Gets the packages                                         |
| `pnpm dev`          | Starts the site for development                           |
| `pnpm build`        | Makes the site in `build/`                                |
| `pnpm check`        | Checks the types and the accessibility warnings of Svelte |
| `pnpm lint`         | Checks the format and the code rules                      |
| `pnpm test`         | Runs the tests that need no browser                       |
| `pnpm test:browser` | Runs the tests in all browsers, without sound in the room |

`pnpm test:browser` tests the built site at `/bongo/`, the same as GitHub Pages. Build it first with `BASE_PATH=/bongo pnpm build`. Firefox needs `libpulse` and a sound server; without them its audio clock stands still and the sound tests fail.

The browser tests have four projects: `chromium` and `firefox` for a computer, and `android` and `iphone` for a phone. `iphone` uses WebKit, the engine of Safari. It is not a real iPhone, so try a real one before a release. To run one project, add `--project=iphone`.

Interface text goes in `messages/da.json` and `messages/en.json`, never in the code. The lint finds text in the markup.

## CI and publishing

`scripts/ci.sh` builds the site and runs all checks. The workflow `.github/workflows/deploy.yml` runs it for each pull request and for each push to `main`. A push to `main` then publishes the same build on GitHub Pages.

`scripts/test-container.sh` runs the same script on your computer, in the same container image. It needs podman.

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
