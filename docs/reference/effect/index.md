# Effect reference

How to write Effect code: `node_modules/.bun/node_modules/effect/AGENTS.md`.

Effect's standard library has already sovled:

## About to write

| Something like | Effect has | See |
| --- | --- | --- |
| **Data** |  |  |
| A type for input, an id, a unit or a state; anything with a `_tag` | Schema, Data | `domain-modeling.md` |
| A helper for arrays, objects, text, dates or sizes | Array, Record, String, DateTime, Duration, ByteSize | `utilities.md` |
| A dependency order, a cycle check, a tree of links | Graph | `utilities.md` |
| Version comparison, a text diff, a glob matcher | SemVer, TextDiff, Glob | `utilities.md` |
| **The machine** |  |  |
| Reading, writing, watching or finding files; joining paths | FileSystem, Path | `files-and-processes.md` |
| Running another program | ChildProcess | `files-and-processes.md` |
| Reading YAML, TOML, CSV, JSON lines or an archive | `effect/encoding` | `files-and-processes.md` |
| Parsing `argv`, help text, a question to the user, terminal output | Command, Flag, Prompt, Terminal | `command-line.md` |
| Environment variables, settings, API keys | Config, Redacted | `config-and-logging.md` |
| Log lines, timings, counters | `Effect.log`, Logger, Metric | `config-and-logging.md` |
| **Other programs** |  |  |
| An API of your own, and its client | HttpApi, or Rpc when both ends are yours | `http-and-rpc.md` |
| A call to someone else's API | HttpClient | `http-and-rpc.md` |
| A TCP, UDP or WebSocket connection; host, port or address parsing | Socket, SocketServer, `effect/net` | `http-and-rpc.md` |
| **Work over time** |  |  |
| An array of waiting jobs, a producer and a consumer | Queue | `coordination.md` |
| Listeners, callbacks, an event emitter | PubSub, SubscriptionRef | `coordination.md` |
| "Only n at a time", a lock, a busy flag | `concurrency`, Semaphore | `coordination.md` |
| Retries, polling, backoff, a timer | Schedule | `coordination.md` |
| A limit per minute, giving up on a failing service | RateLimiter, CircuitBreaker | `coordination.md` |
| A map of results already fetched | Cache | `coordination.md` |
| **Keeping data** |  |  |
| A JSON file of state, a small store | KeyValueStore | `persistence.md` |
| Tables, queries, migrations | SqlClient, SqlSchema, Migrator | `persistence.md` |
| Jobs or results that outlive the process | PersistedQueue, PersistedCache, Workflow | `persistence.md` |
| **Structure** |  |  |
| Something that holds a connection or shared state, has more than one implementation, or needs a stand-in in tests | Services: Context.Service, Layer | Effect's guide, "Writing Effect services" and "Managing resources" |
| A fake, a wait or captured output in a test | Test layers, TestClock, TestConsole | `testing.md` |
| Calling Effect code from a framework or a callback | ManagedRuntime | Effect's guide, "Integrating Effect" |
| A call to a language model, its tools, a chat; an MCP server | `effect/ai` | Effect's guide, "Working with AI modules" |
| A web page's components, state and routes | `effect/ui` | Effect's guide, "Building user interfaces" |

`domain-modeling.md` and `utilities.md` need no Effect runtime, and suit any TypeScript code.
