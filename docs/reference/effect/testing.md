# Testing Effect programs

Tests written with `it.effect` from `@effect/vitest` run in a scope with a test clock and a test console, so time and output are the test's to control. `it.live` uses the real ones. `layer(ServiceLayer)("title", (it) => { ... })` shares one built layer between tests.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `09_testing/10_effect-tests.ts`, `09_testing/20_layer-tests.ts`.

## Test data

- `Schema.decodeSync(Order)({ id: "A-1", placedAt: "2025-01-02T03:04:05Z" })` builds a value from its stored form. Consider it for data with brands, dates or Options, which are awkward to write out; a literal that breaks a rule fails the test.
- `Schema.encodeSync` turns a result back, to compare it in that form.
- `Port.make(7600)` makes a single branded value.

## Time and chance (`effect/testing`)

- **TestClock**: time that moves only when the test says so. `adjust("5 seconds")`, `setTime`; `withLive` for a real wait. Timeouts, schedules and retries then run instantly. To test a program that waits, fork it and then adjust the clock.
- **Clock**, **DateTime**: `Clock.currentTimeMillis` and `DateTime.now` read the clock a test controls.
- **Random**: `nextInt`, `nextIntBetween`, `choice`, `shuffle`, from a generator that a test can seed with `Random.withSeed`.

## Output and input (`effect/testing`)

- **TestConsole**: what `Console` printed. `logLines`, `errorLines`. `Command.runWith(command, { version })(["list"])` runs a command, whose lines can then be read.
- **TestTerminal**: scripted input for prompts. `inputText`, `inputKey`, `output`.

## Services

- `Layer.succeed(Service, Service.of({ ... }))` provides a stand-in, and `Layer.mock` one with only the methods the test calls.
- **KeyValueStore** (`effect/persistence`): `layerMemory`.
- **FileSystem**: `layerNoop({ ... })` with only the operations the test needs, or the real one in `makeTempDirectoryScoped`.
- **ConfigProvider**: `ConfigProvider.layer(ConfigProvider.fromUnknown({ PORT: "7600" }))` in place of the environment.
- **HttpApiTest** (`effect/http-api`), **RpcTest** (`effect/rpc`): a typed client straight onto the handlers, with no server.
- **HttpServer** (`effect/http`): `layerTestClient`, for a server tested over real HTTP.
