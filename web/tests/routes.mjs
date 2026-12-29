// Run against `npm run start -- --port 3100` after a production build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const origin = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3100';
const snapshot = JSON.parse(await readFile(new URL('../../data/projects.json', import.meta.url), 'utf8'));
const routes = ['/explore', '/before-you-build', '/speakers', '/intros', '/log', '/claim', '/_kitchen-sink', ...snapshot.projects.map(p => `/p/${encodeURIComponent(p.slug)}`)];
for (let offset = 0; offset < routes.length; offset += 10) {
  await Promise.all(routes.slice(offset, offset + 10).map(async route => {
    const response = await fetch(new URL(route, origin));
    const html = await response.text();
    assert.equal(response.status, 200, route);
    assert.ok(/<main\b/.test(html), `${route}: missing application content`);
    // The introductions client reads URL search parameters behind Suspense;
    // its heading is hydrated in the browser rather than in the static shell.
    assert.ok(route === '/intros' ? /<h1\b|Loading intro drafts/.test(html) : /<h1\b/.test(html), `${route}: missing heading or expected client shell`);
    if (route.startsWith('/p/')) assert.ok(/id="project-evidence"/.test(html), `${route}: missing evidence`);
  }));
}
const home = await fetch(new URL('/', origin), { redirect: 'manual' });
assert.equal(home.status, 307);
assert.equal(home.headers.get('location'), '/explore');
if (snapshot.projects.length) {
  const fullId = await fetch(new URL(`/p/${encodeURIComponent(snapshot.projects[0].id)}`, origin));
  assert.equal(fullId.status, 200);
  assert.match(await fullId.text(), /id="project-evidence"/);
}
for (const route of ['/p/missing-project-qa', '/p/100%25', '/missing-page-qa']) {
  const response = await fetch(new URL(route, origin));
  assert.notEqual(response.status, 500, route);
  const html = await response.text();
  assert.match(html, /Page not found/, route);
  assert.match(html, /name="robots" content="noindex"/, route);
}

async function archive(input, expectedStatus = 200) {
  const response = await fetch(new URL('/api/archive', origin), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  assert.equal(response.status, expectedStatus);
  const data = await response.json();
  assert.doesNotMatch(JSON.stringify(data), /"(claimed_by|hidden|contact_preferences|drafts|open_to_speaking)":/);
  return data;
}

await archive({ query: ' ' }, 400);
await archive({ query: 'a'.repeat(501) }, 400);
assert.deepEqual((await archive({ query: '???' })).results, []);
const sample = snapshot.projects.find(project => project.title?.trim().length > 2);
if (sample) {
  const query = sample.title;
  const { results, retrieval } = await archive({ query, limit: 5 });
  assert.equal(retrieval.provider, 'local');
  assert.ok(results.length <= 5 && results.some(result => result.project.id === sample.id));
  assert.ok(results.every(({ project }) => !('team' in project)));
  const active = await archive({ query, activeOnly: true });
  assert.ok(active.results.every(({ project }) => project.liveness === 'alive'));
  const { candidates } = await archive({ kind: 'speakers', topic: query, limit: 5 });
  for (const { person, projects } of candidates) {
    assert.ok(person.id);
    assert.ok(projects.length > 0);
    assert.ok(projects.every(project => !('team' in project)));
  }
}

// A different origin must never access the local workspace, including when
// the production server runs with explicit loopback access enabled.
for (const [path, method] of [['/api/intros', 'GET'], ['/api/search', 'POST'], ['/api/speakers', 'POST']]) {
  const response = await fetch(new URL(path, origin), { method, headers: { Origin: 'https://other.invalid' } });
  assert.equal(response.status, 403, path);
}
console.log(`${routes.length} pages, redirects, project IDs, missing routes, public archive and workspace guards passed.`);
