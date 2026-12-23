# Files and processes

Subpath modules are imported by name, e.g. `import { ChildProcess } from "effect/process"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunServices.layer` from `@effect/platform-bun` provides FileSystem, Path, Terminal, Stdio and ChildProcessSpawner.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `60_child-process/10_working-with-child-processes.ts`, `03_stream/30_encoding.ts`.

## Files and paths

- **FileSystem**: `readFileString`, `writeFileString`, `exists`, `makeDirectory`, `readDirectory`, `copy`, `rename`, `remove`, `stat`, `glob`, `watch`. `stream` and `sink` read and write a file as a Stream. `makeTempDirectoryScoped` and `makeTempFileScoped` clean up after themselves.
- **Path**: `join`, `resolve`, `relative`, `basename`, `extname`, `fromFileUrl`. `resolveWithin` refuses paths that escape a root directory.
- **UserDirectories** (`effect/persistence`): the platform's config, data and cache directories for an application.

For state a program keeps for itself, consider a KeyValueStore, in `persistence.md`.

## Processes (`effect/process`)

- **ChildProcess**: commands as values. ``ChildProcess.make`git status` ``, `make("git", ["log"])`, `setCwd`, `setEnv`, `pipeTo` to pipe one into another.
- **ChildProcessSpawner**: runs them. `string` and `lines` collect output, `streamLines` streams it, `exitCode` waits for the result, `spawn` returns a handle with `stdout`, `stderr` and `kill`.
- **CommandLine**: `quote` and `join` build shell-safe command strings; `display` shows a command for logs. Needs no Effect runtime.

## File formats (`effect/encoding`)

- **Yaml**, **Toml**, **Jsonc**, **Json5**, **Ini**: `parse` text to a plain value, synchronously; Yaml also has `stringify`. A Schema can decode the result.
- `Schema.fromJsonString(Order)` reads and writes JSON text.

These read and write a Stream piece by piece, through `Stream.pipeThroughChannel`:

- **Csv**, **Ndjson**: `decodeString` and `encodeString`, and `decodeSchema` for typed rows.
- **Tar**, **Zip**: build archives with `file` and `directory`; `decode` reads them.
- `Stream.decodeText` and `Stream.splitLines` turn bytes into lines, across chunk boundaries.
