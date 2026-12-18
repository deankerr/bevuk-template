# template

Bun monorepo template with Effect 4, oxlint and oxfmt (through Ultracite), Vitest and knip.

## daemon-control

The program's daemon runs in the background as a named instance. The one instance is `live`.

| Command | Does |
| --- | --- |
| `bun run daemon-control deploy live` | Runs the checks, bundles the source as it is, stops the instance and starts it again on the new build |
| `bun run daemon-control start live` | Starts the build last deployed, and waits until it answers |
| `bun run daemon-control stop live` | Stops it, and waits until its port is free |
| `bun run daemon-control status [live]` | Which build each instance runs, or just one |
| `bun run daemon-control logs live [-n 40] [-f]` | What it has printed; `-f` keeps printing |
| `bun run dev <command> --port 7600` | Asks the `live` instance, with the program run from source |
