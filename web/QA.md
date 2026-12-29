# Verification

Use Node.js 22.18 or newer. From the repository root, run

```sh
cd web
node --test scripts/*.test.mjs tests/*.test.mjs
npm run lint
npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
```

In a second terminal, run `QA_BASE_URL=http://127.0.0.1:3100 node tests/routes.mjs` from `web/` with the bundled data source. The check requests every imported project, the application pages, the home redirect, an encoded project ID and missing routes. It also checks the public archive response and workspace access controls.

## Public mode

1. Open Explore on desktop and a phone-sized viewport. Orbit, zoom, reset and focus a project from the list. Try the axes controls and full screen. Without WebGL, use List.
2. Filter by event and check the counts. Try an unmatched search and clear the filters. Check that long project names stay within the screen.
3. Open a project, compare its brief with the source and follow its original links. On projects with a repository, check GitHub and confirm the stored evidence stays visible during a refresh or network error.
4. Search Before you build for terms in a record. Check the reasons, the activity filter and a no-match query.
5. Find speakers. Verify the initial selection is empty, choose a candidate and download the CSV. Check the file includes only your selection.
6. Start an introduction from that candidate. Confirm the recipient, enter your name and context, create a draft, edit it and download it. No message should be sent.

## Local workspace

Restart with `AFTERLIFE_LOCAL_MODE=1 npm run start -- --hostname 127.0.0.1 --port 3100`. Repeat the draft flow, save an edit and reload. Check profile visibility, speaker opt-outs and the operation log. Use an isolated copy of the archive for profile changes.

External services need their documented credentials. The automatic tests use isolated state and mock providers. Keep local workspace endpoints disabled on public hosts. See the [deployment notes](../README.md#deployment-limits).

Local credential files, operation state and generation caches are excluded from Git. Credentials from the formerly tracked root `.env` require rotation if still active.
