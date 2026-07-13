# AnotherRedisDesktopManager

A cross-platform Redis desktop client built with **Vue 2 + Element UI**, bundled by **Webpack 3**, and packaged with **Electron 11**. It is a desktop app (no backend service of its own); it connects to whatever Redis server you point it at.

Dev flow (see `README.md` for the canonical commands):
- `npm start` — Webpack dev server with hot reload on `http://localhost:9988`.
- `npm run electron` — Electron desktop shell that loads the dev server (run after `npm start` has compiled).
- `npm run lint` — ESLint over `src`.

## Cursor Cloud specific instructions

Environment/setup facts specific to running this repo in the Cursor Cloud VM. Dependency installation itself is handled by the startup update script; the notes below are the non-obvious, durable caveats.

### Node version (important)
- This project's toolchain (Webpack 3 / Babel 6 / node-sass 4 / Electron 11) requires **Node 12**. It is installed via `nvm` and set as the nvm default, so a normal shell already resolves to `node v12.x` / `npm 6.x` — no manual `nvm use` is needed for `npm`, `node`, `npm run ...`.
- Do **not** run the build/install with Node 16+/22: Webpack 3 fails on OpenSSL 3, and `node-sass@4.13.0` has no prebuilt binary for those versions (falls back to a source compile that needs Python and breaks).

### Dependencies / lockfile caveat
- The committed `package-lock.json` pins `resolved` tarball URLs to dead Alibaba mirrors (`registry.npm.taobao.org` = expired TLS cert, `registry.nlark.com` = no DNS). The startup update script rewrites those to `registry.npmjs.org` (keeping the pinned versions + integrity) and runs `npm ci`. **Do not** reinstall from the raw committed lockfile, and **do not** delete the lockfile to "fix" installs — a fresh resolution pulls `tunnel-ssh@4.1.6`/`ssh2@1.4.0`, whose modern syntax Webpack 3 cannot parse (`Module parse failed: Unexpected token` in `ssh2/lib/agent.js`). The pinned tree uses `ssh2@0.5.4`, which builds cleanly.
- `npm config` has `strict-ssl=false`. This is required because the GitHub-hosted deps (`json-bigint`, `redis-splitargs`, `vue-json-viewer` forks) carry their own old lockfiles that still hit the taobao host during git-dep preparation; ignoring the expired cert lets npm follow the redirect to the live `cdn.npmmirror.com`.

### Running Electron in the headless VM
- Electron must run on the VM display: `export DISPLAY=:1`.
- It crashes on startup with `GPU process isn't usable. Goodbye.` unless GPU/sandbox are disabled. `npm run electron` does not pass flags, so launch it directly:
  `NODE_ENV=dev node_modules/.bin/electron pack/electron --disable-gpu --disable-software-rasterizer --no-sandbox --disable-dev-shm-usage`
- Start `npm start` first and wait for "Compiled successfully" before launching Electron.

### Testing against Redis
- To exercise the app end-to-end you need a reachable Redis server; connection details are entered in the app UI, not via env vars. `redis-server` is available — start it with `redis-server --daemonize yes` (defaults to `127.0.0.1:6379`, no auth).

### Lint / tests
- `npm run lint` runs `eslint --ext js,vue src --fix`, which **rewrites source files** and currently reports many pre-existing style errors. To check lint without mutating files, run `node_modules/.bin/eslint --ext js,vue src` (no `--fix`).
- There is no automated unit/integration test suite in this repo.
