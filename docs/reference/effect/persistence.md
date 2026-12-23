# Persistence

Subpath modules are imported by name, e.g. `import { KeyValueStore } from "effect/persistence"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`.

Consider a KeyValueStore for state that is looked up by key, and SQL for data that is searched, sorted or joined.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `40_sql/10_basics.ts`.

## Keys and values (`effect/persistence`)

- **KeyValueStore**: `layerFileSystem` keeps it in a directory, `layerSql` in a table, `layerMemory` in memory. `toSchemaStore` types the values, `prefix` divides one store between users.
- **Redis**: a Redis connection, which the modules below can use.

## SQL (`effect/sql`)

- **SqlClient**: tagged-template queries with parameters escaped, and transactions. The driver is a package of its own, `@effect/sql-*`, at the same version as `effect`.
- **SqlSchema**, **SqlResolver**, **SqlModel**: typed query results (`findOne`, `findAll`), batched lookups (`findById`), and repositories generated from a model.
- **Model** (`effect/schema`): one class describing a table's select, insert, update and JSON variants. `GeneratedByDb`, `Sensitive`, `DateTimeInsert`, `UuidV7Insert`.
- **Migrator**: migrations from a directory (`fromGlob`) or a record.

## Results and jobs that outlive the process

- **PersistedCache** (`effect/persistence`): a Cache backed by durable storage.
- **PersistedQueue** (`effect/persistence`): a durable work queue with retries and dead letters, in memory, SQL or Redis.
- **Workflow** (`effect/workflow`): long-running processes that survive restarts, made of `Activity` steps with retries and idempotency keys, durable sleeps (`DurableClock`), signals from outside (`DurableDeferred`) and compensation on failure (`withCompensation`).
- **DurableQueue** (`effect/workflow`): a workflow hands an item to persisted background workers and suspends until a worker records the result.
- **Entity**, **Singleton**, **ClusterCron** (`effect/cluster`): stateful entities addressed by id and spread across machines, processes that run once per cluster, and cron jobs that fire once per cluster.
- **EventLog** (`effect/eventlog`): an event-sourced log with handlers, compaction and optionally encrypted sync to a server.
