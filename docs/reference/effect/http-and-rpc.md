# HTTP, RPC and sockets

Subpath modules are imported by name, e.g. `import { HttpClient } from "effect/http"`, and their source is under `node_modules/.bun/node_modules/effect/src/<subpath>/`. `BunHttpServer` and `BunSocket` in `@effect/platform-bun` run them on Bun.

Effect's own examples, under `node_modules/.bun/node_modules/effect/ai-docs/src/`: `50_http-client/10_basics.ts`, `51_http-server/10_basics.ts`, `51_http-server/20_testing.ts`.

HttpApi and Rpc are each defined once, and the server, the typed client and the test client come from that definition.

## HttpApi (`effect/http-api`)

- **HttpApi**: an API defined as data: `HttpApi`, `HttpApiGroup` and `HttpApiEndpoint` with Schema payloads, responses and errors. The same definition drives the server (`HttpApiBuilder`), a typed client (`HttpApiClient`) and documentation (`OpenApi.fromApi`, `HttpApiScalar`).
- **HttpApiSecurity**, **HttpApiMiddleware**: `bearer`, `apiKey` and `basic` security schemes, and middleware that provides the authenticated user to handlers.
- **HttpApiError**: ready-made error responses such as `NotFound`, `BadRequest` and `Conflict`, plus RFC 9457 problem details.
- **HttpApiClient**: a fully typed client from the same `HttpApi` definition.

## Rpc (`effect/rpc`)

- **Rpc**, **RpcGroup**: typed procedures, with streaming responses.
- **RpcServer**: serves a group over HTTP, WebSocket, stdio or a worker. `layerHttp`.
- **RpcClient**: calls one. `layerProtocolHttp`, `layerProtocolSocket`.

## HTTP client (`effect/http`)

- **HttpClient**: `get`, `post` and the other methods. Combinators wrap a client once for every request it makes:
  - `filterStatusOk` fails on non-2xx responses.
  - `retryTransient` retries network errors and 408, 429, 500, 502, 503 and 504 responses on a Schedule, and `retryAfterAtMost` honours `Retry-After`.
  - `mapRequest` adds a base URL or authentication to every request.
  - `withRateLimiter`, `withCircuitBreaker`, `timeout`, `followRedirects`.
- **HttpClientRequest**: `bodyJson`, `schemaBodyJson`, `bearerToken`, `setUrlParams`, `prependUrl`, `acceptJson`, `bodyFormData`, `bodyStream`.
- **HttpClientResponse**: `schemaBodyJson` decodes the body, `matchStatus` branches by status code, `stream` reads the body as a Stream, `links` parses the `Link` header for pagination.
- **FetchHttpClient**: `layer` provides an HttpClient backed by `fetch`.
- **Headers**: `parseRetryAfter`, `retryAfterDuration`, `parseLink`, and `redact` to hide credentials in logs.

## Plain HTTP server (`effect/http`)

- **HttpRouter**: routes and middleware without a typed API definition. `add`, `route`, `prefixPath`, `schemaJson`, `schemaPathParams`. `toWebHandler` turns a router into a `Request => Response` function for any host.
- **HttpServerRequest**: `schemaBodyJson`, `schemaSearchParams`, `schemaHeaders`, `schemaCookies`, `schemaBodyMultipart`.
- **HttpServerResponse**: `json`, `text`, `html`, `file`, `stream`, `redirect`, `setCookie`.
- **HttpMiddleware**: `cors`, `compression`, `logger`, `tracer`, `rateLimit`, `xForwardedHeaders`.
- **HttpStaticServer**: serves a directory of files.
- **Multipart**, **Cookies**, **Etag**: uploads with size limits, cookie handling, ETag generation.
- **HttpServer**: `serve`, and `layerTestClient` for testing a server through an HttpClient.

## GraphQL (`effect/graphql`)

- **GraphQL**: typed schemas and resolvers.
- **GraphQLClient**: typed queries and subscriptions. `pages` and `items` follow paginated connections.

## Sockets and addresses

- **Socket** (`effect/socket`): TCP and WebSocket connections. `fromWebSocket`, `layerWebSocket`, `toStream`; `BunSocket.makeNet` and `makeTls` open TCP and TLS ones.
- **SocketServer** (`effect/socket`): `run` handles each connection; `BunSocketServer.layer` listens.
- **DatagramSocket** (`effect/socket`): UDP.
- **Host**, **IpNetwork** (`effect/net`): parsing and printing hosts, ports and addresses. `hostPortFromString`, `formatHostPort`, and `contains` for CIDR checks. Need no Effect runtime.
- **Dns** (`effect/net`): lookups.
- **Sse**, **Ndjson** (`effect/encoding`): event streams and newline-delimited JSON, with `decodeDataSchema` and `decodeSchema` for typed messages. Messages split across packets are put together for you.

## Auth

- **Jwt**, **Jwk**, **Jwks** (`effect/jose`): `sign`, `verify`, `verifyWithKeySet` against a JWKS, `decodeUnverified` to inspect a token, and JWE encryption.
- **Password** (`effect/crypto`): password hashing and verification in PHC format.

Retries, rate limits and caching for calls are in `coordination.md`.
