<p align="center">
  <img src="icon.svg" alt="OpenSERP Logo" width="21%">
</p>

# OpenSERP on StartOS

> Everything not listed in this document should behave the same as upstream
> OpenSERP. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

OpenSERP is a self-hosted API that returns structured results from Google,
Yandex, Baidu, Bing, DuckDuckGo, and Ecosia, and extracts the pages it finds.
This package runs the upstream server with a hardened fixed configuration and
adds a second container running the official MCP adapter, so AI agents can use
the same search backend as tools.

- **Upstream repo:** <https://github.com/karust/openserp>
- **Wrapper repo:** <https://github.com/Start9-Community/openserp-startos>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

Two images, both built by this repository.

| Property      | Value                                                    |
| ------------- | -------------------------------------------------------- |
| Images        | `openserp` and `mcp`, built from `Dockerfile` and `mcp/` |
| Architectures | x86_64, aarch64                                          |
| Commands      | both images' own entrypoints, with arguments             |

| Subcontainer | Purpose                                               |
| ------------ | ----------------------------------------------------- |
| `openserp`   | The search server and its bundled headless Chromium   |
| `mcp`        | The MCP adapter, which calls the server over loopback |

The `openserp` image is upstream's final stage rebuilt: the Go server and
`config.yaml` copied from `karust/openserp`, on a digest-pinned
`chromedp/headless-shell` with Debian's `ca-certificates` for the server's own
HTTPS requests, plus `mutool` (MuPDF) for PDF extraction and `tini` for
process reaping, matching upstream's image. The pinned Chromium's compiled
root store no longer lists emSign ECC Root CA - G3 (checked for this digest),
and the installed system bundle excludes it (the build asserts that). The
image therefore adds an explicit deny record for G3 in the `chrome` user's NSS
database at `/home/chrome/.pki/nssdb` as a second line of defense. The
checked-in certificate is a deny record, not a trust anchor. The rebuild is
temporary:
return to upstream's `karust/openserp` only after both its browser and system
trust stores reject G3 — an image's build date alone does not establish that,
and upstream's current image still lists G3 in its browser and ships no CA
bundle at all. It runs as the unprivileged `chrome` user. With `runAsInit`, the
image's `tini` entrypoint runs as PID 1 and reaps orphaned Chromium processes.
OpenSERP has 45 seconds to shut down, including up to 30 seconds to drain
active requests.

The `mcp` image pins Node, `@openserp/mcp`, and the full dependency graph in
`mcp/package-lock.json`. It runs as the base image's `node` user. Both
containers share one network namespace, so the adapter reaches the server on
loopback.

The wrapper fixes the server's settings rather than exposing them:

- invalid upstream TLS certificates are rejected;
- request-supplied proxy URLs are refused;
- the browser process pool is capped at two Chrome processes;
- extraction uses up to three URLs at a time with a 20-second per-URL budget;
- the MCP adapter waits longer than the largest batch's deadline;
- leakless browser cleanup is on;
- logs go to stderr only, with no `logs.txt` file;
- CORS is off on the OpenSERP API.

The extraction limit is per request, so simultaneous batches multiply it.

## Volume and Data Layout

OpenSERP keeps no application state. The package saves the API password in
`store.json` on the `main` volume, so the StartOS gate survives a restart.

| Volume | Mount Point | Purpose                                                         |
| ------ | ----------- | --------------------------------------------------------------- |
| `main` | not mounted | Holds `store.json`, the API password; not mounted into a container |

Search cache, cookies, proxy health, browser lanes, and circuit-breaker state
live in memory and are gone at restart. That is upstream's design, not a
packaging choice — there is no database and no result store to keep.

## File Models

One model, and it holds nothing OpenSERP itself reads — only the password the
StartOS proxy checks.

| Model        | File                          | Format |
| ------------ | ----------------------------- | ------ |
| `store.json` | `store.json` on `main`'s root | JSON   |

It holds one key, `apiPassword`, written only by the **Set API Password**
action. `setupInterfaces` reads it reactively and hands it to the OS reverse
proxy, so rotating it re-arms the gate without a restart. A hand edit to
`apiPassword` is picked up the same way. While no password is set, the proxy
gate admits nobody; the critical task keeps the service stopped, so its
interfaces are not reachable until a password is set.

The wrapper passes OpenSERP settings through environment variables and leaves
the image's `config.yaml` unchanged.

## Dependencies

None. OpenSERP does need outbound DNS and HTTPS to reach the search engines and
the pages it extracts; a server with no egress will start and pass its health
check but fail every query.

## Network Access and Interfaces

Two interfaces, both plain HTTP terminated by StartOS.

| Interface | Id    | Type | Port | Description                                          |
| --------- | ----- | ---- | ---- | ---------------------------------------------------- |
| API       | `api` | api  | 7000 | Search, extraction, statistics, and the Swagger docs |
| MCP       | `mcp` | api  | 3333 | Streamable HTTP transport for agent tools            |

The API interface opens at `/docs`; callers use the root of the address as
their base URL. The MCP interface opens at `/mcp`, which is also the path an
agent connects to.

**OpenSERP has no authentication of its own**, so this package has StartOS
supply it. Both bindings carry `proxy.auth`, an HTTP basic gate the OS reverse
proxy enforces before a request reaches the container: every proxied address
answers `401` with `WWW-Authenticate: Basic realm="OpenSERP"` until the caller
presents the username `admin` and the stored password. Nothing inside the
container changes — the gate is entirely at the edge.

The gate covers both proxy legs of each binding — the bridge address as well
as the TLS one — so every address a person can reach (LAN, mDNS, private and
public domains) demands the credential. A sibling service that resolves the
platform's internal bridge address therefore sends the same username and
password; the bridge is the supported dependent path, not a credential-free
one. The gate protects the network edge, not the container from other services:
any service on the shared bridge can dial OpenSERP's container address
directly. Treat that path as inside the server's trust boundary — it is not a
supported integration address. The external port is assigned by StartOS and
must not be hard-coded.

What the gate does not cover: web content returned by a search is still
untrusted input for whatever agent consumes it. The API's `/docs` page also
loads Swagger UI from `unpkg.com` without an integrity hash, so a compromised
CDN response could act with the credentials a browser sends to that origin.

## Installation and First-Run Flow

**The service will not start until an API password is set.** A `critical` task
raised at install points at the action that sets one, and StartOS refuses
`start` while it stands. Nothing is listening until the task is cleared; once
running, every address demands the credential.

Nothing else is configured. Once the password is set the server starts, and the
MCP adapter follows once the server's health check passes.

## Actions

One action, used once for setup and thereafter for rotation.

**Set API Password** (`set-password`)

- **When to run it** — at install, when the critical task asks for it; later,
  whenever the password should be rotated or has been lost.
- **What it changes** — `apiPassword` in `store.json`, and through it the
  credential the OS reverse proxy enforces. Nothing inside the container.
- **Cost** — within about a minute, with no restart: the interfaces re-arm
  reactively (about ten seconds in testing).
- **Repeat safety** — safe to repeat; each run replaces the credential, and
  every client still using the old one starts getting `401`. When a password is
  already stored, the action warns of this and asks for confirmation; the first
  run does not.
- **Outputs** — the username (always `admin`) and the password, masked and
  copyable. The form pre-fills with the current password, so it doubles as a
  way to look it up.

## Tasks

One task, and it blocks startup by design.

| Task             | Severity   | Raised by                            | Cleared by         |
| ---------------- | ---------- | ------------------------------------ | ------------------ |
| Set API Password | `critical` | Init, whenever no password is stored | Running the action |

The task condition is re-evaluated reactively, so setting the password clears
the task without a restart.

## Health Checks

Two checks, one per container, ordered.

| Check      | Displayed | Method                                        | Grace |
| ---------- | --------- | --------------------------------------------- | ----- |
| `openserp` | "API"     | `GET /health` run inside the server container | 30 s  |
| `mcp`      | "MCP"     | `GET /health` on the adapter                  | 5 s   |

Upstream's `/health` succeeds when at least one search engine is available and
reports per-engine status in its body, so a failure after the grace period
usually means egress is blocked or every engine is rate-limiting — check the
body before suspecting the container. The adapter's check only proves its
transport is listening; the server's check is what covers the backend. The
adapter does not start until the server is ready, so an `mcp` failure with
`openserp` green points at the adapter itself.

## Backups and Restore

The `main` volume is copied wholesale — `sdk.Backups.ofVolumes('main')` —
including `store.json`. A restore returns the password with the installation;
a fresh install has none and raises the critical task. There is no OpenSERP
application state to preserve.

## Limitations and Differences

The differences below are visible to a user or an integrator; everything else
matches upstream.

1. **The authentication is StartOS's, not OpenSERP's.** Upstream ships no login
   at all; this package gates both addresses with HTTP basic at the OS reverse
   proxy. Every client therefore needs the credential, including MCP clients,
   which must be able to send an `Authorization` header or accept it in the URL.
2. **No proxy pool, no 2Captcha, no engine tuning.** Upstream supports all
   three; this package ships fixed settings and exposes no action to change
   them.
3. **Caches and cookies do not survive a restart.** Held in memory by design, so
   the first query after a restart pays full latency.
4. **Search depends on the engines cooperating.** Rate limiting and CAPTCHAs at
   the far end surface as failed queries against a healthy service.

---

## Quick Reference for AI Consumers

```yaml
package_id: openserp
images: [openserp, mcp] # openserp: karust/openserp on chromedp/headless-shell (temporary rebuild)
architectures:
  - x86_64
  - aarch64
subcontainers:
  - openserp # the search server
  - mcp # the MCP adapter
volumes:
  main: null # holds store.json (API password); not mounted
file_models:
  - store.json
startos_managed_env_vars:
  - OPENSERP_SERVER_HOST
  - OPENSERP_SERVER_PORT
  - OPENSERP_SERVER_INSECURE
  - OPENSERP_PROXIES_ALLOW_REQUEST_PROXY_URL
  - OPENSERP_CORS_ENABLED
  - OPENSERP_APP_BROWSER_PATH
  - OPENSERP_APP_MAX_PROCESSES
  - OPENSERP_APP_LEAKLESS
  - OPENSERP_APP_LOG_FORMAT
  - OPENSERP_APP_SAVE_LOG
  - OPENSERP_EXTRACT_MAX_CONCURRENT
  - OPENSERP_EXTRACT_TIMEOUT
  - OPENSERP_BACKEND
  - OPENSERP_BASE_URL
  - OPENSERP_TIMEOUT_MS
dependencies: []
interfaces: # both gated by proxy-enforced HTTP basic, user `admin`
  api: { type: api, port: 7000 }
  mcp: { type: api, port: 3333 }
actions:
  - set-password
tasks:
  - { action: set-password, severity: critical }
health_checks:
  - openserp # displayed "API"
  - mcp # displayed "MCP"
```
