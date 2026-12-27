# HTTP, RPC and sockets

Subpath modules are imported by name, e.g. `import { HttpClient } from "effect/http"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunHttpServer` and `BunSocket` in `@effect/platform-bun` run them on Bun.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `50_http-client/10_basics.ts`, `51_http-server/10_basics.ts`, `51_http-server/20_testing.ts`.

HttpApi and Rpc are each defined once, and the server, the typed client and the test client come from that definition.

- **HttpApi** (`effect/http-api`): an API defined as data, with Schema payloads, responses and errors. The server, a typed client and OpenAPI documentation come from it. It has security schemes, middleware that provides the authenticated user, and ready-made error responses.
- **Rpc** (`effect/rpc`): typed procedures, with streaming responses, served over HTTP, WebSocket, stdio or a worker.
- **HttpClient** (`effect/http`): requests and responses with bodies decoded by Schema. A client is wrapped once for every request it makes: a base URL, authentication, failing on non-2xx responses, retrying network errors and transient statuses on a Schedule, honouring `Retry-After`, rate limits and timeouts. `FetchHttpClient.layer` provides one backed by `fetch`.
- **HttpRouter**, **HttpServer** (`effect/http`): routes and middleware without a typed API definition. The parts of a request are decoded by Schema. There is middleware for CORS, compression and logging, and modules for cookies, multipart uploads, ETags and static files. `HttpRouter.toWebHandler` turns a router into a `Request => Response` function for any host.
- **GraphQL**, **GraphQLClient** (`effect/graphql`): typed schemas, resolvers, queries and subscriptions. Paginated connections are followed for you.
- **Socket**, **SocketServer**, **DatagramSocket** (`effect/socket`): TCP, TLS, WebSocket and UDP. `BunSocket.makeNet` and `makeTls` open TCP and TLS connections, and `BunSocketServer.layer` listens.
- **Dns** (`effect/net`): lookups. `Host` and `IpNetwork`, which parse hosts, ports and addresses, need no runtime and are in `standard-library.md`.
- **Sse**, **Ndjson** (`effect/encoding`): event streams and newline-delimited JSON as typed messages. Messages split across packets are put together for you.
- **Jwt**, **Jwk**, **Jwks** (`effect/jose`): signing and verifying tokens, against a JWKS too, and JWE encryption.
- **Password** (`effect/crypto`): password hashing and verification in PHC format.

Retries, rate limits and caching for calls are in `coordination.md`.
