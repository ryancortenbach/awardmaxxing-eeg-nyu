// Prints the live-send posture before a real student is let through.
//
//   node apply/live-check.mjs [--recipes=apply/recipes] [--json]
//
// This is a read-only checklist, not a gate. It answers the questions an operator
// asks before AWARD_APPLY_LIVE=1: is a route allowlist set, is the service paused, is
// there a credential key, is the repair model configured, and how many reviewed
// recipes are on disk. It never opens a browser and never reads a password.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplyAgent } from './agent.mjs';
import { createRecipeStore, hasReviewedReceivers, validateRecipe } from './recipes.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(argument => {
  const [key, value = 'true'] = argument.replace(/^--/, '').split('=');
  return [key, value];
}));
const directory = args.recipes || fileURLToPath(new URL('./recipes', import.meta.url));
const agent = createApplyAgent();
const store = createRecipeStore(directory);
const recipes = store.ids().map(id => store.get(id)).filter(recipe => recipe?.reviewed && !validateRecipe(recipe).length);
const external = recipes.filter(recipe => recipe.policy.submission === 'agent' &&
  !['localhost', '127.0.0.1'].includes(new URL(recipe.url).hostname));
const reviewedReceivers = external.filter(hasReviewedReceivers).length;
const hosts = String(process.env.AWARD_APPLY_HOSTS ?? '').split(',').map(host => host.trim()).filter(Boolean);
const keySource = process.env.AWARD_ACCOUNT_KEY ? 'AWARD_ACCOUNT_KEY' : process.env.AWARD_ACCOUNT_KEY_FILE
  ? 'AWARD_ACCOUNT_KEY_FILE' : existsSync(join(process.cwd(), '.data/accounts'))
    ? 'account-key files beside each student' : 'ephemeral (no key configured)';
const warnings = [];
if (process.env.AWARD_APPLY_LIVE === '1' && !hosts.length) {
  warnings.push('AWARD_APPLY_LIVE=1 with no AWARD_APPLY_HOSTS allowlist: every reviewed host can send.');
}
if (process.env.AWARD_APPLY_LIVE === '1' && keySource.startsWith('ephemeral')) {
  warnings.push('Live sending without a durable account key: a restart loses managed-account passwords.');
}
if (process.env.AWARD_APPLY_LIVE === '1' && process.env.AWARD_APPLY_PAUSED === '1') {
  warnings.push('The live switch is on but the service is paused; nothing will send.');
}
if (!recipes.length) warnings.push('No reviewed recipes were found at ' + directory + '.');
if (external.length > reviewedReceivers) {
  warnings.push((external.length - reviewedReceivers) + ' external routes lack reviewed POST receivers and cannot send.');
}
const report = {
  live: process.env.AWARD_APPLY_LIVE === '1',
  paused: process.env.AWARD_APPLY_PAUSED === '1',
  allowlist: hosts.length ? hosts : 'all reviewed hosts',
  accountKey: keySource,
  agent: { provider: agent.provider, configured: agent.configured, model: process.env.AWARD_AGENT_MODEL || '' },
  autoRepair: process.env.AWARD_AGENT !== 'off',
  recipes: recipes.length,
  externalRoutes: external.length,
  reviewedReceivers,
  warnings,
};
console.log(args.json ? JSON.stringify(report, null, 2) : [
  'live switch       ' + (report.live ? 'ON' : 'off'),
  'paused            ' + (report.paused ? 'yes' : 'no'),
  'allowlist         ' + report.allowlist,
  'account key       ' + report.accountKey,
  'repair model      ' + report.agent.provider + (report.agent.configured ? ' (configured)' : ' (not configured; semantic repair only)'),
  'auto repair       ' + (report.autoRepair ? 'on' : 'off'),
  'reviewed recipes  ' + report.recipes,
  'external routes   ' + report.reviewedReceivers + '/' + report.externalRoutes + ' with reviewed POST receivers',
  '',
  ...(warnings.length ? ['Warnings:', ...warnings.map(warning => ' - ' + warning)] : ['No warnings.']),
].join('\n'));
