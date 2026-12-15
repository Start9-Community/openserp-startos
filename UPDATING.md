# Updating the upstream version

This package pins three things independently: the upstream
[OpenSERP](https://github.com/karust/openserp) image, the
`chromedp/headless-shell` base the root `Dockerfile` rebuilds it on, and the MCP
adapter built from `mcp/`.

## Determining the upstream version

- **openserp** ([karust/openserp](https://github.com/karust/openserp)) — pick a
  stable numeric tag from Docker Hub; never `latest` or a floating minor:

  ```sh
  docker buildx imagetools inspect karust/openserp:<new version> \
    --format '{{range .Manifest.Manifests}}{{.Platform.OS}}/{{.Platform.Architecture}} {{end}}'
  ```

  Both `linux/amd64` and `linux/arm64` must be present. The current pin lives in
  `startos/manifest/index.ts` at `images.openserp.source.dockerBuild.buildArgs.OPENSERP`.

- **headless-shell** — re-pin the `HEADLESS_SHELL` digest beside it to the
  current `stable` build on every bump, read from
  `docker buildx imagetools inspect chromedp/headless-shell:stable`.
  Chromium's trusted roots are compiled in. For the pinned Chromium, check its
  `net/data/ssl/chrome_root_store/root_store.textproto` for a `trust_anchors`
  entry with
  `sha256_hex: "86a1ecba089c4a8d3bbe2734c612ba341d813e043cf9e8a862cd5c57a36bbe6b"`
  (emSign ECC Root CA - G3) — it must be absent — and keep the Dockerfile's
  `ca-certificates` guard, which asserts the installed bundle excludes the same
  certificate. The explicit NSS distrust record stays until upstream's image
  is fixed and the rebuild is removed (issue #7).
  `assets/emsign-ecc-root-ca-g3.pem` is that public certificate,
  from Chromium's tagged
  `net/data/ssl/chrome_root_store/root_store.certs`. Never import it as
  trusted: the SSL trust flag must remain `p` (prohibited).

- **@openserp/mcp** ([openserpapi/mcp](https://github.com/openserpapi/mcp)) —
  the adapter is pinned in `mcp/package.json`, its graph in
  `mcp/package-lock.json`, and its Node base by digest in `mcp/Dockerfile`.

## Applying the bump

- Bump `OPENSERP` and re-pin `HEADLESS_SHELL` in `startos/manifest/index.ts`.
- Compare the tagged Dockerfile's final stage with the root `Dockerfile`, which
  rebuilds it: the files it copies, the packages it installs, and the `chrome`
  user. Then compare the Compose file, config sample, and OpenAPI spec
  against what this package assumes: the entrypoint and its `serve` flags, the
  `chrome` user, the browser path in `OPENSERP_APP_BROWSER_PATH`, the internal
  port, and the `OPENSERP_*` variable names the wrapper sets.
- Check that the API still disables CORS, verifies TLS certificates, and
  rejects request-supplied proxy URLs.
- On OpenSERP or MCP image bumps, re-check the extraction deadline chain.
  OpenSERP computes a batch ceiling as
  `ceil(20 / extract.max_concurrent) * 2 * extract.timeout`. The package pins
  `OPENSERP_EXTRACT_MAX_CONCURRENT=3` and `OPENSERP_EXTRACT_TIMEOUT=20s`, so a
  full 20-URL batch is bounded by `7 * 40s = 280s`. Keep that below
  `OPENSERP_TIMEOUT_MS` (`290000`) and below Node/undici's response-header
  timeout (`300000ms` on Node 22.23.5). The timeout values are duration
  strings; a bare number fails startup. If upstream removes `extract.timeout`
  from its defaults, the environment pin goes inert without an error, so
  verify the key still exists. The same formula bounds `extract=true` search
  enrichment, which the old 120-second adapter timeout could also lose.

## Bumping the MCP adapter

1. Confirm the Node base in `mcp/Dockerfile` supports amd64 and arm64; the
   adapter itself is pure JavaScript and carries no architecture metadata.
2. Regenerate the lock in `mcp/` with
   `npm install --package-lock-only --ignore-scripts`, read the dependency diff,
   and run `npm audit --omit=dev`.
3. Update the Node base digest in `mcp/Dockerfile` and verify it with
   `docker buildx imagetools inspect`.
4. Re-read the transport for changes to its route, protocol version, or
   authentication — the endpoint is exported as a user-facing interface, so a
   change in what it accepts is a change in this package's exposure.
