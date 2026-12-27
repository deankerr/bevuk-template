# Effects

What Effect has for work that waits, can fail or holds a resource: files, processes, the network, time and storage. All of it runs inside an Effect program. How to write one: `node_modules/.bun/node_modules/effect/AGENTS.md`.

A program that is not built on Effect can still use these for one part of its work. `Effect.runPromise(program)` runs an Effect from plain code, and a ManagedRuntime keeps its services between calls: Effect's guide, "Integrating Effect".

Types, parsers and helpers for plain values need none of this. They are in `standard-library.md` and `domain-modeling.md`.

## About to write

| Something like | Effect has | See |
| --- | --- | --- |
| **The machine** |  |  |
| Reading, writing, watching or finding files; joining paths | FileSystem, Path | `files-and-processes.md` |
| Running another program | ChildProcess | `files-and-processes.md` |
| Reading CSV, JSON lines or an archive | `effect/encoding` | `files-and-processes.md` |
| Parsing `argv`, help text, a question to the user, terminal output | Command, Flag, Prompt, Terminal | `command-line.md` |
| Environment variables, settings, API keys | Config, Redacted | `config-and-logging.md` |
| Log lines, timings, counters | `Effect.log`, Logger, Metric | `config-and-logging.md` |
| **Other programs** |  |  |
| An API of your own, and its client | HttpApi, or Rpc when both ends are yours | `http-and-rpc.md` |
| A call to someone else's API | HttpClient | `http-and-rpc.md` |
| A TCP, UDP or WebSocket connection | Socket, SocketServer | `http-and-rpc.md` |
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
| A call to a language model, its tools, a chat; an MCP server | `effect/ai` | Effect's guide, "Working with AI modules" |
| A web page's components, state and routes | `effect/ui` | Effect's guide, "Building user interfaces" |
