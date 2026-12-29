import json
from argparse import Namespace
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import Mock, patch

from afterlife_ingest import cli, devpost, github
from afterlife_ingest.fetch import FetchError


class TestArchiveRefresh(TestCase):
    def start_patch(self, patcher):
        self.addCleanup(patcher.stop)
        return patcher.start()

    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.snapshot = Path(directory.name) / "projects.json"
        self.event = {"id": "event", "title": "Original", "gallery_url": "https://example.test/"}
        self.project = {"id": "devpost:one", "event_id": "event", "title": "One", "github_repo": "owner/one", "gh_stars": 6}
        self.snapshot.write_text(json.dumps({
            "events": [self.event], "projects": [self.project, {"id": "devpost:two", "event_id": "event"}],
        }))
        self.start_patch(patch.object(cli, "PROJECTS_JSON", self.snapshot))
        self.start_patch(patch.object(cli, "log_run"))
        self.client = self.start_patch(patch.object(cli, "CachedClient"))

    def refresh(self, result):
        self.start_patch(patch.object(devpost, "list_london_hackathons", return_value=[self.event]))
        self.start_patch(patch.object(devpost, "gallery_entries", return_value=[{"url": "https://devpost.com/software/one"}]))
        self.start_patch(patch.object(devpost, "scrape_project", side_effect=[result]))
        cli.cmd_scrape(Namespace(refresh=True, max_projects=1, max_hackathon_pages=1, max_hackathons=1))
        return json.loads(self.snapshot.read_text())["projects"]

    def test_partial_refresh_preserves_other_projects_and_repo_evidence(self):
        updated = {**self.project, "title": "Latest"}
        del updated["gh_stars"]
        records = self.refresh(updated)
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]["title"], "Latest")
        self.assertEqual(records[0]["gh_stars"], 6)

    def test_failure_does_not_replace_a_good_archive(self):
        records = self.refresh(FetchError("gallery offline"))
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0], self.project)

    def test_github_refresh_bypasses_cache_and_unavailable_repo_clears_old_counts(self):
        self.client.return_value.json.side_effect = FetchError("404 repository")
        cli.cmd_enrich(Namespace(refresh=True))
        self.assertTrue(self.client.call_args.kwargs["refresh"])
        info = json.loads(self.snapshot.read_text())["projects"][0]
        self.assertEqual(info["liveness"], "unknown")
        self.assertIsNone(info["gh_stars"])

    def test_repository_identity_is_parsed_from_github_only(self):
        self.assertEqual(devpost._github_repo(["https://github.com/org/my-project.git"]), "org/my-project")
        self.assertIsNone(devpost._github_repo(["https://example.test/github.com/owner/name"]))

    def test_empty_devpost_page_is_not_a_record(self):
        client = Mock()
        client.html.return_value = "<html><title>Unavailable</title></html>"
        with self.assertRaises(FetchError):
            devpost.scrape_project(client, {"url":"https://devpost.com/software/one"}, self.event)


    def test_private_repository_does_not_contribute_evidence(self):
        client = Mock()
        client.json.return_value = {"private": True, "stargazers_count": 45, "pushed_at": "2026-04-04T20:30:00Z"}
        info = github.enrich(client, self.project, "2026-03-01")
        self.assertEqual(info["liveness"], "unknown")
        self.assertIsNone(info["gh_stars"])
        self.assertIsNone(info["gh_pushed_at"])
        self.assertEqual(client.json.call_count, 1)

    def test_missing_repository_fields_leave_previous_data_intact(self):
        self.client.return_value.json.return_value = {"message": "Unavailable"}
        cli.cmd_enrich(Namespace(refresh=True))
        self.assertEqual(json.loads(self.snapshot.read_text())["projects"][0], self.project)
