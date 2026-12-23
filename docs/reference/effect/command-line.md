# Command-line programs

Subpath modules are imported by name, e.g. `import { Command } from "effect/cli"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunServices.layer` from `@effect/platform-bun` provides what a command needs to run.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `70_cli/10_basics.ts`.

## Arguments and prompts (`effect/cli`)

- **Command**: commands with typed flags and arguments, and a handler. `make`, `withSubcommands`, `withDescription`, `withExamples`, `run`. `wizard` fills a command in interactively.
- **Flag**, **Argument**: typed inputs that parse as they are read. `String`, `Int`, `Literals`, `File`, `FileText`, `FileSchema`, `Directory`, `Redacted`, `KeyValuePair`; `optional`, `withDefault`, `withAlias`, `variadic`. `withFallbackConfig` reads a missing flag from the environment, `withFallbackPrompt` asks for it.
- **Prompt**: interactive input. `String`, `Password`, `Confirm`, `Select`, `MultiSelect`, `AutoComplete`, `Toggle`, `Date`, `File`; `all` asks several in turn.
- **GlobalFlag**: the built-in `--help`, `--version`, `--completions` and `--log-level`, and flags shared by every subcommand.

## Output

- **Console**: `log`, `error`, `table`, `group` and `withGroup` for indented sections, `time` and `withTime`. Logs are in `config-and-logging.md`.
- **Terminal**: `readLine`, `readInput` for key presses, `display`, and the terminal `columns` and `rows`.
- **Stdio**: `args`, `stdin`, and `stdoutIsTerminal` for deciding between plain and decorated output.
