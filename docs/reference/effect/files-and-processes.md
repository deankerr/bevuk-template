# Files and processes

Subpath modules are imported by name, e.g. `import { ChildProcess } from "effect/process"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunServices.layer` from `@effect/platform-bun` provides FileSystem, Path, Terminal, Stdio and ChildProcessSpawner.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `60_child-process/10_working-with-child-processes.ts`, `03_stream/30_encoding.ts`.

## Files and paths

- **FileSystem**: reading, writing, copying, removing, finding with a glob and watching files, and a file as a Stream. `makeTempDirectoryScoped` and `makeTempFileScoped` clean up after themselves.
- **Path**: joining and resolving paths. `resolveWithin` refuses paths that escape a root directory.
- **UserDirectories** (`effect/persistence`): the platform's config, data and cache directories for an application.

For state a program keeps for itself, consider a KeyValueStore, in `persistence.md`.

## Processes (`effect/process`)

- **ChildProcess**: commands as values, ``ChildProcess.make`git status` ``, with a working directory, an environment, and one piped into another.
- **ChildProcessSpawner**: runs them, and collects or streams their output, or returns a handle to the running process.

## File formats (`effect/encoding`)

These read and write a Stream piece by piece, through `Stream.pipeThroughChannel`:

- **Csv**, **Ndjson**: text to typed rows and back.
- **Tar**, **Zip**: building and reading archives.
- `Stream.decodeText` and `Stream.splitLines` turn bytes into lines, across chunk boundaries.

YAML, TOML, JSONC, JSON5 and INI text is parsed synchronously, with no runtime: `standard-library.md`, "Encodings and formats".
