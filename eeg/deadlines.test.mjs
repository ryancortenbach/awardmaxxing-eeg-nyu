import test from 'node:test';
import assert from 'node:assert/strict';
import handle, { deadlines } from '../netlify/server/index.mjs';

test('deadlines expose only public, dated records in chronological order', async () => {
  const rows = deadlines(new Date('2026-12-13T00:30:00Z'));
  assert.ok(rows.length > 0);
  for (const [i, row] of rows.entries()) {
    assert.deepEqual(Object.keys(row), ['id', 'name', 'deadline', 'sourceUrl']);
    assert.ok(row.deadline >= (rows[i-1]?.deadline ?? '2026-12-12'));
    assert.match(row.sourceUrl, /^https:\/\//);
  }
  const url = 'https://example.test/eeg/deadlines';
  assert.equal((await handle(new Request(url))).status, 200);
  assert.equal((await handle(new Request(url, { method: 'POST' }))).status, 405);
  assert.equal((await handle(new Request(url + '/other'))).status, 404);
});
