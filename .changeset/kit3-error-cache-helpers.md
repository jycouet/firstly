---
'firstly': patch
---

- `stackHandleClientError`: the base masks only `unknown` errors, `error()` and framework errors keep their message
- `withStaleDeployReload`: refetch failed chunks with `cache: 'reload'` before reloading, so a cached chunk 404 doesn't survive the reload
- `handleCaching`: docs say what it actually sees (not `/_app/*`), plus a CDN note
