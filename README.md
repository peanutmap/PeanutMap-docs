# PeanutMap API Docs

Standalone, multilingual [Scalar](https://scalar.com/products/api-references/integrations/html-js) API reference for **api-docs.peanutmap.org**.
The website links here; this project is built and deployed independently of Frontend-User and BackendApi.

## Local development

Requires Node.js 22+ and npm.

```bash
npm ci
npm test
npm run dev
```

Open `http://localhost:4174`. The server binds to `0.0.0.0`; set `PORT` to change the port.
`npm run build` generates `dist/`; `npm run preview` serves that existing output.
The server is for local preview; Cloudflare Pages serves the production static files.

## GitHub and Cloudflare Pages

Push **the contents of this code/ repository** to your GitHub repository. Do not push the parent project memory directory, node_modules/, or dist/.
Connect that repository to Cloudflare Pages using Git integration:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root (leave blank) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | `22` (also recorded in `.node-version`) |
| Environment secrets | None |

Pages installs dependencies from `package-lock.json`; you can set `NODE_VERSION=22` explicitly in Pages if needed.
After the first successful build, add `api-docs.peanutmap.org` under the Pages project's Custom domains settings and follow Cloudflare's DNS instructions.
GitHub repository creation, pushing, Cloudflare account configuration, and DNS changes are performed by the owner.
There is no required GitHub Actions workflow, API server, database, Pages Function, or Wrangler secret.

## Interface contract

`BackendApi/code/docs/openapi.json` is the authoritative backend contract.
This repository commits a **public projection** in `spec/openapi.json` so a clean GitHub checkout builds without any sibling repository or private network access.

To update after reviewing a backend API release:

```bash
npm run sync:spec -- /absolute/path/to/BackendApi/code/docs/openapi.json
npm test
npm run build
```

Review and commit `spec/openapi.json` and `spec/provenance.json` together with the matching documentation changes.
The projection retains the original request/response definitions, selects 12 explicitly allowed business paths, removes unreferenced internal schemas, adds readable summaries and request examples, and uses the public PeanutMap brand and production API origin.
`spec/provenance.json` records source/output SHA-256 hashes and import time; it contains no local absolute path.
Do not independently edit field definitions here or fetch an unversioned spec during production builds.

The site supports English, Simplified Chinese, Traditional Chinese, and Russian. On first visit it follows `navigator.languages`; the header language selector can override or restore browser detection. Manual preferences are stored locally when storage is available.

Edit the English introduction in `content/overview.md` and translations in `content/{zh,zh-TW,ru}/overview.md`. Each translated `messages.json` covers endpoint summaries, field descriptions, and tags. Missing translations fail the build; protocol field names, scopes, routes, and constraints remain unchanged. Scalar's built-in UI localization uses the same selected language.

The build generates `/openapi/{en,zh,zh-TW,ru}.json` and an English `/openapi.json` for compatibility. Header downloads follow the active language. Translated tags use `x-displayName` so operation anchors remain stable when switching languages.

The compact fixed header uses Scalar-aligned neutral colors and a keyboard-accessible language menu. It measures its rendered height with ResizeObserver and passes `--scalar-custom-header-height` to Scalar so anchors, navigation, and mobile layouts clear the header. The favicon is shared with the PeanutMap website (`public/favicon.ico`).
Scalar renders endpoint navigation, schema details, search, JSON download, and built-in multilingual request snippets, including cURL, Java, Node.js, Python, Go, and other supported clients.
There are no hand-written per-language demo downloads. Every request code card has its own language picker: choosing Python in one endpoint does not change Java or cURL in another. The global Client Libraries control is hidden.

`scripts/scalar-adapter.mjs` applies a single, guarded compatibility adjustment to the **copied** Scalar 1.87.0 standalone bundle. Scalar CodeExample already maintains local selection; the adapter suppresses its workspace-wide selection event in reference mode while preserving API-client mode. It does not modify node_modules, generate replacement snippets, or access Vue internals. The expected upstream SHA-256 and unique match are checked at build time: a package upgrade requires reviewing the adapter rather than silently falling back to linked selections. The same guarded adapter routes Markdown clipboard writes through `src/clipboard.mjs`: secure contexts retain Scalar’s asynchronous ClipboardItem path, while local HTTP previews use a temporary selection if the Clipboard API is absent or rejects the write. Markdown generation, success/error feedback, and per-operation selection remain owned by Scalar. The helper restores focus and selection and reports failure if neither write path succeeds.

## Runtime boundaries

Scalar `1.87.0` and its full browser resource tree are copied from the npm package to `dist/scalar/`.
The browser does not depend on a CDN or need credentials to read documentation.
Telemetry and remote default fonts are disabled. The reference does not use a third-party request proxy.
Live-request controls are hidden for this release; documentation browsing and code generation do not call production query endpoints.
Authentication is described as Bearer API Key; no real key is bundled or persisted.

Enabling the live client later requires reviewing the production API's exact allowed Origins, key handling, and paid-query confirmation. Do not solve CORS by sending keys through an unrelated public proxy.

## Structure

- `spec/`: versioned public contract and provenance.
- `content/`: English introduction, translated guides, and descriptive text catalogs.
- `scripts/`: public projection, validation, build, and local preview.
- `src/`: thin HTML shell, Scalar wiring, locale policy, header labels, and styles.
- `public/`: favicon and Cloudflare Pages response headers.
- `tests/`: public-contract boundary and request-example checks.

Official Scalar references were checked through the upstream npm package README/configuration and https://scalar.com/products/api-references/integrations/html-js.
