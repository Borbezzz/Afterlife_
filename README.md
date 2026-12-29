<h1 align="center">Afterlife</h1>

<p align="center">
  <strong>What happened to that hackathon project?</strong><br>
  Search London hackathons, see what the team built and check whether the code has changed since the event.
</p>

<p align="center">
  <a href="#run-locally"><strong>Run Afterlife ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="data/projects.json">Browse the source records</a>
  &nbsp; · &nbsp;
  <a href="ingest/README.md">Refresh the archive</a>
</p>

[![Afterlife’s interactive project map with activity filters and a browsable project index](docs/images/archive.jpg)](#follow-a-project)

<p align="center">
  <a href="#follow-a-project">Walkthrough</a> &nbsp; / &nbsp;
  <a href="#check-the-repository">GitHub activity</a> &nbsp; / &nbsp;
  <a href="#find-a-speaker">Speakers</a> &nbsp; / &nbsp;
  <a href="#draft-an-introduction">Introductions</a> &nbsp; / &nbsp;
  <a href="#how-the-archive-works">How it works</a> &nbsp; / &nbsp;
  <a href="#run-locally">Setup</a>
</p>

## Follow a project

You’re planning a panel on keeping outdoor crews safe in extreme heat. A team at the **Health in Climate London Hackathon** built [HeatGuard](https://devpost.com/software/heatguard-piw9ab). What does it do, and who could explain the decisions behind it?

| 01 &nbsp; Find related work | 02 &nbsp; Compare the event’s projects |
| --- | --- |
| ![Search for heat safety in Before you build](docs/images/search.jpg) | ![The list filtered to Health in Climate London Hackathon](docs/images/projects.jpg) |
| Open **Before you build**, enter `heat safety` and choose **Search projects**. Look for the words that matched each record. | In **Explore**, choose **List**, then select the event. Narrow the results by activity or domain. |

Switch to **Map** and look for HeatGuard. Choose its name in the project index or select its point. **Open project** brings up the team’s write-up, tools and original links.

![HeatGuard selected on the map with its project summary in the side panel](docs/images/focus.jpg)

<details>
<summary><strong>How do I read the map?</strong></summary>

- Each point represents a project. Colour shows repository activity at the last import. **Unverified** means the archive lacks a usable signal.
- Change the X, Y and Z axes to compare different dimensions. Team size, tools used and likes are scaled to the highest count in the archive.
- Model estimates appear only for matching source records. Social impact potential and reported outcomes measure different things. Open the panel for the evidence and its limits.
- Drag to rotate and zoom to inspect nearby points. **Fit results** frames the filtered set. **Reset view** returns to the full map. Use **List** without WebGL.

</details>

<details>
<summary><strong>Exploring on a phone?</strong></summary>

Use the sliders button to choose the axes. The project index sits below the map. Tap a project name, then **Open project** to read the write-up and see the evidence.

<p align="center">
  <img src="docs/images/mobile-map.jpg" width="36%" alt="Mobile map with a compact toolbar and activity counts">
  &nbsp; &nbsp;
  <img src="docs/images/mobile-project.jpg" width="36%" alt="Mobile HeatGuard overview with project actions and recorded activity">
</p>

</details>

## Check the repository

HeatGuard’s imported activity summary records a push in October. Choosing **Check GitHub now** revealed a December push to [fcistud/heatguard](https://github.com/fcistud/heatguard). The two dates answer different questions. One tells you what the archive knew at import time. The other comes from GitHub when you ask.

![HeatGuard’s project record, archived evidence, current GitHub activity and public team profiles](docs/images/heatguard.jpg)

The check sends a read-only request from your browser to GitHub’s public API. It leaves the imported record alone. GitHub may rate-limit requests, and a private or unavailable repository can’t be checked. A recent push alone says little about whether anyone is using the product.

## Find a speaker

1. Open **Speakers** and enter `HeatGuard`. Choose how many people to review and select **Find speakers**.
2. Follow the project titles and Devpost profiles. A team credit shows involvement in a project. Confirm a person’s role and interest before inviting them.
3. Tick the people you want to keep. **Download CSV** includes just your selection, with project names, reasons and evidence URLs.

![Speaker results with one builder selected for CSV export](docs/images/speakers.jpg)

## Draft an introduction

Choose **Draft an intro** next to a builder. Check the project and recipient, enter your name and explain why you’d like to connect. **Create draft** prepares an editable message. You can also address the whole team from a project page.

![A draft invitation based on a selected project, recipient and example panel invitation](docs/images/draft.jpg)

*These screenshots were captured in the running app with imported public records. Alex and the panel invitation are examples. No message was sent.*

On a public host the text stays in the page. Copy or download it before leaving. A local workspace can also save edits and reopen drafts. Forwarding to a configured Zero adapter requires a separate action.

## How the archive works

| Source | What you see |
| --- | --- |
| [Devpost import](ingest/) | Event names, project descriptions, tools, links and public team members |
| [GitHub enrichment](ingest/afterlife_ingest/github.py) | Repository activity, stars and up to 100 commits after a two-week grace period |
| [Search](web/lib/intelligence.ts) | Keyword matches across titles, tools, topics, builders and write-ups. Optional local providers add graph or semantic retrieval. |
| [Project briefs](web/lib/project-briefs.ts) and [map dimensions](web/lib/axes.ts) | Offline summaries and estimates tied to the source used to generate them. Changed records use their own text and public counts until regenerated. |

The Next.js app reads Supabase when configured. Without a connection, it uses [the bundled import](data/projects.json). The archive is a snapshot. To include recent events or refresh activity across the archive, follow the [ingestion guide](ingest/README.md).

## Run locally

Use Node.js 22.18 or newer and npm. From the repository root, run

```sh
cd web
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No key is required for archive search, project browsing, speaker selection, CSV or template drafts.

<details>
<summary><strong>Optional services and storage</strong></summary>

Copy [web/.env.local.example](web/.env.local.example) to `web/.env.local` and fill in only the services you use. Restart the server after changing the file. Keep service keys server-side.

| Service | Settings |
| --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Apply [the migration](supabase/migrations/0001_init.sql). Enable GitHub OAuth and register the `/claim` callback for ownership checks. |
| OpenAI | `OPENAI_API_KEY` enables local model features. The example file lists model overrides for summaries, map classifications and briefs. |
| Cognee | `COGNEE_API_KEY`, `COGNEE_API_URL`, `COGNEE_DATASET`. Optional settings include `COGNEE_DATASET_ID` and `COGNEE_TIMEOUT_MS`. |
| Zero | `ZERO_DRAFT_ENDPOINT` and, where required, `ZERO_API_KEY` for the draft adapter |
| Telemetry | Set `COPILOTKIT_TELEMETRY_DISABLED=true` to disable CopilotKit runtime telemetry. |
| Site metadata | `NEXT_PUBLIC_SITE_URL` for canonical and social URLs |

Local profiles, drafts, operation logs and the semantic index live in ignored files under `data/local/`. Profile controls can hide builders or opt them out of speaker discovery. A local preference without GitHub verification does not establish ownership.

</details>

<details>
<summary><strong>Refresh model data or sync Cognee</strong></summary>

Run these optional commands from the repository root. Generation and cloud sync require credentials and can incur charges.

```sh
node web/scripts/generate-project-briefs.mjs
node scripts/generate-axes.mjs
node scripts/generate-impact-lenses.mjs
node scripts/sync-cognee.mjs --dry-run
node scripts/sync-cognee.mjs
node scripts/sync-cognee.mjs --status
```

Add `--wait` to sync or status to wait for graph processing. Sync uploads changed public records and excludes private claim answers, drafts, hidden builders and local discovery opt-outs. Remove earlier uploads through the dataset controls when necessary. The local `/api/cognee` endpoint reports dataset access and processing status.

</details>

### Deployment limits

For Vercel, use `web` as the root, select Next.js, enable source files outside the root directory and keep the default output directory. Set the install and build commands to `npm ci` and `npm run build`.

Public visitors can search, shortlist, export and prepare a draft in the browser. Queries go to the server for archive matching. Intro text stays in the page. Paid search, chat, saved drafts and operation history belong to the same-origin loopback workspace. Keep `AFTERLIFE_LOCAL_MODE` unset on public hosts. Hosting a shared workspace requires authentication and durable storage scoped to each account.

### Verify the production build

From `web/`, run

```sh
node --test scripts/*.test.mjs tests/*.test.mjs
npm run lint
npm run build
AFTERLIFE_LOCAL_MODE=1 npm run start -- --hostname 127.0.0.1 --port 3100
```

In a second terminal, run `QA_BASE_URL=http://127.0.0.1:3100 node tests/routes.mjs` from `web/`. See [QA notes](web/QA.md) for additional checks.

[MIT License](LICENSE) applies to the code. Project descriptions and third-party assets belong to their original authors.
