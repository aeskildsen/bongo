# AGENTS.md

Rules for coding agents. `DEVELOPING.md` has the commands, the tests and the CI. `docs/design-rules.md` has the rules for the interface. Read both before you change anything.

- Without `node` on the PATH, run each command through the dev shell: `nix develop -c pnpm <script>`.
- `pnpm test` is the fast loop. `just test` runs the CI job in the CI image. A pass there counts as green.
- Do not run `pnpm test` and `pnpm check` at the same time. Both write `src/lib/paraglide/`.
- Tests must make no sound in the room, and must not use the browser of the person.
- On the screen and in the documentation, a box is a "machine" ("maskine"). In the code it is a `Box`, because `Machine` is the sound layer.
- All interface text is in `messages/`, Danish and English. Never leave a text empty. The words of the recipes stay English.
- A patch from an older version must still open and sound the same. If a new version reads the document in a different way, increase `FORMAT` in `src/lib/patch/patch.ts`, and convert the old one.
- Before you change how something looks or behaves on the screen, read `.claude/skills/bongo-interface/SKILL.md` and follow it.
- Everything must work with a mouse, a finger and only the keyboard.
- Only `src/lib/sound/engine.ts` knows the sound engine.
- Write comments and documentation in the style of ASD-STE100: short sentences, simple words, one meaning for each word.
- Call the people who use Bongo "users", not "children", "kids" or "pirates". Only the README and other central documentation give the target age group, never a comment in the code.
- Commit messages and pull request titles use Conventional Commits.
