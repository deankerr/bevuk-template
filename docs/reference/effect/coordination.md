# Coordinating work

Limits, queues, events, retries and shared resources.

Most concurrency is `Effect.forEach(items, f, { concurrency: 4 })` or `Effect.all` with the same option: it runs at most that many, stops the rest when one fails, and leaves nothing running. The modules here cover work that does not start and end in one place.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `06_schedule/10_schedules.ts`, `01_effect/07_pubsub/10_pubsub.ts`, `05_batching/10_request-resolver.ts`, `01_effect/05_resources/20_layer-side-effects.ts`.

## Limits

- **Semaphore**: at most n at once, across the program. `make(1)` is a lock. `withPermit`, `withPermits`, `resize`; `withPermitsIfAvailable` gives up when it is taken.
- **PartitionedSemaphore**: one permit pool shared fairly across keys, e.g. so one tenant can't take every slot.
- **RateLimiter** (`effect/persistence`): so many per period, by key, in memory or Redis.
- **CircuitBreaker** (`effect/persistence`): stops calling a failing service for a while. `consecutive` or `rate` failure policies.

## Queues and events

- **Queue**: one producer's work for one consumer to take. `bounded` makes producers wait when it is full, `dropping` and `sliding` lose the newest or oldest; `offer`, `take`, `takeAll`, `end`. `Stream.fromQueue` reads one as a Stream.
- **PubSub**: every subscriber gets every message. `publish`, `subscribe`, `Stream.fromPubSub`.
- **SubscriptionRef**: shared state, with a `changes` stream that gives the value now and after each update.
- **Deferred**: one value, set once, that others wait for. **Latch**: a gate that opens and closes.

## Time

- **Schedule**: when to do something again. `spaced`, `fixed`, `exponential`, `cron`, `jittered`, `recurs`, `upTo`; used with `Effect.retry` for failures and `Effect.repeat` for polling.
- `Effect.timeout` and `Effect.sleep` for a single wait.
- **ExecutionPlan**: ordered fallbacks, each with its own attempts and schedule, e.g. a primary endpoint then a backup. `Effect.withExecutionPlan`.

## Shared results and resources

- **Cache**: results by key, with capacity and TTL; concurrent lookups for the same key share one computation. `get`, `refresh`, `invalidate`. **ScopedCache** entries own resources that are released on eviction.
- **Request**, **RequestResolver**: single lookups batched and deduped into bulk calls, DataLoader style. `Effect.request`.
- **Pool**: a set of reusable resources such as connections. `make`, `makeWithTTL`, `get`, `invalidate`.
- **RcRef**, **RcMap**: a resource acquired on first use and released when the last user lets go. RcMap does this per key.
- **Resource**: a value refreshed on a schedule or by hand.
- **LayerMap**: a separate layer built per key, e.g. services per tenant.

## Work in the background

`concurrency`, a Queue or a Stream often does the job without managing fibers directly. Consider these when work has to outlive the call that started it.

- `Effect.forkScoped` starts one and stops it with the scope, usually that of the layer that starts it.
- **FiberSet**: many, all stopped when their scope closes. **FiberMap**: one per key, a new one replacing the last. **FiberHandle**: one, latest wins. Their `runtime` starts effects from plain callbacks.
- **Worker** (`effect/workers`): work on another thread, for computation that would block, typically through `RpcClient.layerProtocolWorker`.
