# Command-line programs

Subpath modules are imported by name, e.g. `import { Command } from "effect/cli"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunServices.layer` from `@effect/platform-bun` provides what a command needs to run.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `70_cli/10_basics.ts`.

## Arguments and prompts (`effect/cli`)

- **Command**: commands with typed flags and arguments, subcommands and a handler. Help text, `--version`, shell completions and `--log-level` come with it, and `wizard` fills a command in interactively.
- **Flag**, **Argument**: typed inputs that parse as they are read: text, numbers, a fixed set of words, files, directories, secrets, or any Schema. A missing flag can be read from the environment with `withFallbackConfig`, or asked for with `withFallbackPrompt`.
- **Prompt**: interactive input: text, a password, a confirmation, a choice of one or several, a date, a file.

## Output

- **Console**: output with tables, indented groups and timings. Logs are in `config-and-logging.md`.
- **Terminal**: lines and key presses read from the terminal, and its size.
- **Stdio**: `args`, `stdin`, and `stdoutIsTerminal` for deciding between plain and decorated output.
