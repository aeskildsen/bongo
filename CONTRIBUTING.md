# Contributing

Contributions are welcome, also from people who have not contributed to a project before.

- **Report bugs and request features** in [Issues](../../issues)
- Commit messages must conform to the [Conventional Commits](https://www.conventionalcommits.org/) specification
- All contributors are expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md)
- Security issues must be reported privately; see [SECURITY.md](SECURITY.md)
- By contributing, you confirm that you have the right to license your contribution under the project [licence](LICENSE)

## Ideas and problems

You do not need to write code to help. Try Bongo with coding pirates, and tell us in an [issue](../../issues) what they did, what they wanted to do, and where they stopped. An issue can be in Danish or English.

## Pull requests

- For a new feature, open an issue first, so that we can talk about it before you spend time on it. A correction does not need an issue.
- Keep one change in each pull request.
- Run `just lint` and `just test` before you open it. `DEVELOPING.md` tells you how to set them up. If you cannot run them, open the pull request anyway: GitHub runs the same checks.
- A change of the interface follows the [design rules](docs/design-rules.md).
- A change that users can see adds a line under `## [Unreleased]` in `CHANGELOG.md`.

## AI-assisted contributions

You may use AI assistance for code, documentation, and GitHub communication. Every contribution must have a responsible person in the loop who reviews and understands it before submission and remains accountable for it.

- AI-assisted contributions must meet the same project standards as other contributions.
- Check AI-assisted material for licence and attribution requirements before submission.
- AI tools may assist reviews, but a person must make the final decision.
- Answer questions about your contribution and respond to feedback yourself, without relaying messages between reviewers and AI tools.
- Do not add an AI identity to `Signed-off-by` or `Co-authored-by` trailers. `Signed-off-by` is a commit trailer for a person who makes the stated certification.
- You may disclose material AI assistance with an `Assisted-by:` trailer, for example `Assisted-by: tool:model`.
- Routine tools for grammar, spelling, or language clarity do not need disclosure.
