import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { FIXTURE_PATH } from './db.mjs';

const run = promisify(execFile);
const PYTHON = process.env.FBGS_PYTHON
  || join(homedir(), 'Development/fb-group-scraper/ad-library/.venv/bin/python');
const BRIDGE = new URL('../connector_check.py', import.meta.url).pathname;

export const expandHome = value => value?.startsWith('~') ? join(homedir(), value.slice(1)) : value;

function parseBridge(stdout) {
  const line = String(stdout).trim().split('\n').filter(Boolean).pop();
  if (!line) throw new Error('The connector returned no output.');
  return JSON.parse(line);
}

async function bridge(args, timeout = 150_000) {
  try {
    const { stdout } = await run(PYTHON, [BRIDGE, ...args], { timeout, maxBuffer: 8 * 1024 * 1024 });
    return parseBridge(stdout);
  } catch (error) {
    if (error.stdout) {
      try { return parseBridge(error.stdout); } catch { /* fall through */ }
    }
    if (error.killed) return { ok: false, error: 'timeout', message: 'The connector timed out.' };
    return { ok: false, error: 'connector_error', message: error.message.slice(0, 240) };
  }
}

export function fixtureData() {
  return JSON.parse(readFileSync(FIXTURE_PATH, 'utf8'));
}

export function fixtureGroups() {
  return fixtureData().groups;
}

export async function validateConnection(connection, mode) {
  if (mode === 'fixture') {
    return { ok: true, status: 'ready', reason: 'Fixture connector.' };
  }
  if (!connection.account_ref) {
    return { ok: false, status: 'needs_sign_in', reason: 'No account credential is enrolled.' };
  }
  const result = await bridge(['--validate', '--account', expandHome(connection.account_ref)]);
  if (result.ok) return { ok: true, status: 'ready', reason: result.reason };
  return {
    ok: false,
    status: result.status ?? 'needs_sign_in',
    reason: result.reason ?? result.message ?? 'The session is not usable.',
  };
}

const ERROR_MAP = {
  not_a_member: 'no_access',
  access_required: 'access_lost',
  session_missing: 'needs_sign_in',
  account_missing: 'needs_sign_in',
  rate_limited: 'rate_limited',
  page_limit: 'incomplete',
  cursor_stalled: 'incomplete',
};

/**
 * Read one group. Returns the whole selected window so the caller can persist a
 * checkpoint once. On failure the caller keeps the previous checkpoint.
 */
export async function checkGroup({ group, connection, cursor, limit, since, mode, replay, proxy }) {
  if (mode === 'fixture') {
    const fixture = fixtureGroups()[group.id];
    if (!fixture) {
      return { ok: false, error: 'no_fixture', message: 'No saved response for this group.' };
    }
    if (fixture.failFirstAttempt && !(group.fixtureFailures > 0)) {
      return { ok: false, error: 'access_lost', message: 'Group access must be re-approved.' };
    }
    const all = fixture.posts ?? [];
    const start = replay || !cursor ? 0 : Number(String(cursor).replace('offset:', '')) || 0;
    const page = all.slice(start, start + limit);
    const next = start + page.length;
    return {
      ok: true,
      group: { id: fixture.facebookId, name: fixture.name, privacy: fixture.privacy },
      posts: page,
      cursor: `offset:${next}`,
      hasNext: next < all.length,
      pages: 1,
      checkedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    };
  }

  if (!connection.account_ref) {
    return { ok: false, error: 'needs_sign_in', message: 'No account credential is enrolled.' };
  }
  if (!group.url) {
    return { ok: false, error: 'no_group_url', message: 'Group link and membership are not recorded.' };
  }
  const args = ['--account', expandHome(connection.account_ref), '--group', group.url,
    '--limit', String(limit), '--max-pages', '8'];
  if (cursor && !replay) args.push('--cursor', cursor);
  if (since) args.push('--since', since);
  if (proxy) args.push('--proxy', proxy);
  const result = await bridge(args);
  if (result.ok) return result;
  return {
    ok: false,
    error: ERROR_MAP[result.error] ?? result.error ?? 'failed',
    message: result.message ?? 'The group check failed.',
  };
}
