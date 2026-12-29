# Refresh the archive

The importer finds London hackathons on Devpost, reads public project pages and checks linked GitHub repositories. The web app can use the resulting [archive](../data/projects.json) directly.

## Update the files

Use Python 3.10+ and [uv](https://docs.astral.sh/uv/). From `ingest/`, run

```sh
uv sync
uv run afterlife-ingest scrape --refresh --max-projects 50
uv run afterlife-ingest enrich --refresh
```

- **Scrape** fetches at most the requested number of project records on a refresh. It merges them by ID and retains earlier records outside the batch or unavailable during the run. Review changes in Git before publishing.
- **Enrich** updates GitHub evidence for the entire archive. The API can require two calls per repository. Set `GITHUB_TOKEN` in your environment or an ignored root `.env` file for a higher rate limit. Use a token limited to public reads. The importer saves its progress on errors.
- **Caching** stores responses under `data/cache/`. Without `--refresh`, scrape uses existing records towards its project limit and enrich skips previously classified repositories. Use the flag on both commands to fetch new data.
- **Review** the results in `data/projects.json` and failures in `data/agent_runs.jsonl`. Restart the web app to pick up the changes. If you use Supabase as the app’s source, update that database too.

## Read the status

| Import value | App label | Evidence at import |
| --- | --- | --- |
| `alive` | Active | A push within 60 days, after the two-week grace period when the event date is known |
| `dormant` | Dormant | An older push after the grace period, or an older push with no event date |
| `dead` | Inactive | No recorded pushes, or no pushes beyond the grace period |
| `unknown` | Unverified | No linked repository or GitHub returned 404 |

During the first two weeks after an event, a push after the event day counts as active. A repository with pushes only during or before the event is dormant during that period. Commit counts show up to 100 commits after the grace period. Earlier imports may use other labels for unavailable repositories. A missing repository alone cannot show whether a team stopped work.

## Optional uploads

For Supabase, apply [the migration](../supabase/migrations/0001_init.sql) first. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the importer environment. Review the data and run logs before uploading.

```sh
uv run afterlife-ingest load-supabase
```

For Cognee, see the [repository guide](../README.md#run-locally) for cloud sync. To use the Python integration with your configured Cognee instance, run

```sh
uv run afterlife-ingest load-cognee
uv run afterlife-ingest search "has anyone built a WhatsApp bot for community events?"
```

## Maintenance

- Run `uv run python -m unittest discover -s tests -v` for offline refresh checks.
- Adjust `LONDON_MARKERS` to change venue and title matching. Some Devpost galleries are private. The importer records unavailable pages and spaces out requests.
- Keep private exports in ignored `data/private/`. Only public records belong in the archive.
