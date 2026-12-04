# Project Continuance — 1.6.2 (WordPress + GitHub Pages)

Howard is the public-facing terminal of HUTCH-1, an interactive archival reconstruction. The terminal runs in a browser and can be opened from the Project Continuance page of Unnameable Media. This release separates the public static interface from the server-side inference and archive service.

## Install / update

1. In WordPress: Appearance → Themes → Add New → Upload Theme. Select the companion **unnameable-theme-1.27.5.zip**. Replace the existing Unnameable theme with the uploaded version; activate it if necessary. Your existing WordPress content and stored provider settings are not replaced.
2. Open [the existing Project Continuance repository](https://github.com/iopie/project-continuance). Extract this release ZIP and upload the `docs/` directory at the repository root using Add file → Upload files. Commit the changes. Replace the old README if desired. Old standalone PHP folders are not used by this version. Never upload credentials or the WordPress theme to the public repository.
3. Under repository Settings → Pages, choose Deploy from a branch → `main` (or your existing default branch) → `/docs` → Save. Once Pages has published, open https://iopie.github.io/project-continuance/.
4. In WordPress Tools → Project Continuance, confirm the Terminal URL is `https://iopie.github.io/project-continuance/`. Existing `/continuance/` defaults migrate automatically; any other custom URL remains unchanged until you change it. Confirm the providers are configured, test them there, and enable visitor live access only if you want a public inference service. Set an appropriate hourly provider-call limit. Then open Project Continuance on the magazine and launch Howard.

No separate hosting deployment, file-manager upload, or server shell is needed. This package does not require GitHub Actions or an additional PHP application directory outside WordPress.

## Architecture

- GitHub Pages: terminal UI, projection, worker, voice and visual controls; `docs/index.html` is the entry point.
- WordPress: `https://unnameable.media/?um_continuance_api=1&route=health` and related routes; PHP, archive, Native replies, streamed model requests, memo compiler, session and memo state. Public routes accept requests from the configured GitHub Pages origin. The original credentials manager remains in the theme. No provider credentials are delivered to the browser.
- Browser session: a randomly generated 256-bit identifier, stored per tab (when sessionStorage is available), sent in a header to both the worker and the UI API. The API uses no WordPress login cookies. Session state is stored in non-autoload WordPress database options and expires after seven days of inactivity. Conversation history remains browser-local under the terminal's existing settings. Public API users do not gain administrator privileges.
- Provider priority: OpenRouter → GLM → Groq → optional Qwen → Native; order may be adjusted in the terminal. The public live setting and site-wide hourly budget remain in WordPress. CORS is not authentication; public live access consumes the configured budget and may be used by automated clients. Disable it if unwanted.
- The wire stores up to 20 memos, 10 term-history runs, and 3,000 recent story records in WordPress. A bundled memo is available before the first successful live refresh.

PHP 8.1+ is required. PHP cURL and SimpleXML are needed for hosted inference and live wire refresh respectively; OpenSSL is needed for saved credentials. The optional Qwen server is not included in this two-upload deployment and needs its own local process. Native mode does not require external provider credentials.

## Validation

Reconstructed from the previous 1.6.1 PHP and 1.27.4 theme releases. PHP syntax and JS syntax checked; local HTTP fixture tested allowed/disallowed origins, preflight, required anonymous session token, isolated settings, credential-write rejection, health/boot/memo/cortex/pad, and Native streaming with Azorian citations. Archive, memo history and agent parity tested using a simulated WordPress options database. Actual WordPress/MySQL hosting, live inference, RSS retrieval and browser deployment have not been verified. If the host redirects API requests, blocks OPTIONS, or buffers streaming, check hosting/cache settings. Do not cache the `um_continuance_api` endpoint.
