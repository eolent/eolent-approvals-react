# Before the release

`@eolent/approvals` is not released and this repository is private until it is (the add-on is open source, plan decision APQ1, so it is built to be public: no machine path, customer or secret). Nothing here publishes a package, tag or release.

## What to switch at the release

1. **Release the .NET module** (`eolent-approvals-dotnet`, version `V`) first, so its golden description `openapi/approvals.v1.json` is final.
2. Take that description: `pnpm api:refresh <path of openapi/approvals.v1.json at the release>`, then `pnpm api:generate`, and commit both (`pnpm api:check` fails otherwise).
3. Set `version` in `packages/approvals/package.json` to `V`, raise the kit devDependencies (and `scripts/consumer-smoke.ts`, `kit`) to the kit version `V` if it is released (they are `0.2.0-alpha.8` now; the peer range `>=0.2.0-alpha.6 <0.3.0` already allows `V`), move the `Unreleased` entries of `packages/approvals/CHANGELOG.md` into the section of `V`, and update the version table of `README.md`.
4. **Make the repository public and create the ruleset of the `main` branch.** GitHub's plan does not offer rulesets on a private repository, so it is saved in [`main-protection.ruleset.json`](main-protection.ruleset.json) (the one of eolent-invoicing-react): `gh api -X POST repos/eolent/eolent-approvals-react/rulesets --input docs/main-protection.ruleset.json`. Until then pull requests are merged by the maintainer after a green CI.
5. Follow [`releasing.md`](releasing.md): the trusted publisher on npmjs.com, the `release` environment, `PUBLISH_ENABLED`, register the repository in ReviewBot, then tag.
6. Add the module's entry to the hub's catalog.

## The kit

The screens are built on kit versions that are already on npm (`0.2.0-alpha.8`). Nothing in this repository is packed from another checkout of eolent-react, so there is no temporary kit feed to switch off. (The nightly `kit-main.yml` checks against the kit's main branch on purpose; it publishes nothing.)

Tracked in issue #5.

The same list is tracked in https://github.com/eolent/eolent-approvals-react/issues/5.
