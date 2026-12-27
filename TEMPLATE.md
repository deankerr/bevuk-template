# Template

## Building a project with this template

- Replace the root package name `template` and the scope `@template` with the project's own, wherever they appear: every `package.json`, the imports, and the service identifiers. Run `bun install` to update `bun.lock`.
- Remove or adapt the demo code.
- Delete this file, and the line in `AGENTS.md` that points to it.

## Maintaining this template

- Versions are exact, and some move together. Bun is the same release in `engines.bun` and `packageManager`. `effect`, every `@effect/*` package and `vitest` share the catalog because Effect releases them as one and `@effect/vitest` peers on Vitest. `effect-tsgo patch` accepts only the `oxlint` and `oxlint-tsgolint` versions it supports, so those are upgraded with `@effect/tsgo`. `@interfere/landmines` is upgraded with Ultracite, whose preset names its rules.
- The demo tests an upgrade. It uses the common Effect syntax on purpose, so `check` and `test` after upgrading Effect, `@effect/tsgo`, Ultracite or oxlint show whether the rule adjustments in `oxlint.config.ts` still hold.
- A package's `test` script names the root config, which Vitest started inside a package would otherwise skip, and filters to its own directory with `"$PWD/"`, so the script is the same in every package.
- `--bun` runs Vitest under Bun instead of Node, so code that uses Bun's APIs runs in tests as it does in production.
