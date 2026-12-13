// Evergreen route watch: open every reviewed application form and report whether the
// script still matches. With --repair, write a candidate script for a form that moved;
// with --promote, replace the reviewed script (the old one is kept in history/).
//
//   node apply/watch.mjs                       # every recipe under apply/recipes
//   node apply/watch.mjs --repair              # write <id>.candidate.json where it can
//   node apply/watch.mjs --promote --hosts=example.org
//   node apply/watch.mjs --account-host=portal.example.org --account-email=test@example.org
//
// The watch clicks nothing on a live form except a sign-in with the supplied test
// account. It never fills an application and never submits. Run it from cron and alert
// on a non-zero exit; that is the drift alarm. `--json` prints one machine object.
import { launchBrowser } from './cdp.mjs';
import { fillAccountForm, inspectAccountPage, inspectPage, submitAccountForm } from './page.mjs';
import { createApplyAgent } from './agent.mjs';
import { createRecipeStore, schemaFingerprint } from './recipes.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(argument => {
  const [key, value = 'true'] = argument.replace(/^--/, '').split('=');
  return [key, value];
}));
const directory = args.recipes || new URL('./recipes', import.meta.url).pathname;
const hosts = String(args.hosts || '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
const limit = Number(args.limit || 0);
const accountHost = String(args['account-host'] ?? '').trim().toLowerCase();
const accountEmail = args['account-email'];
const accountPassword = process.env.AWARD_WATCH_ACCOUNT_PASSWORD;
if (args['account-password'] !== undefined || ((accountHost || accountEmail) && !(accountHost && accountEmail && accountPassword))) {
  console.error('For a reviewed test sign-in, supply --account-host and --account-email with AWARD_WATCH_ACCOUNT_PASSWORD in the environment.');
  process.exit(2);
}
const store = createRecipeStore(directory);
const agent = createApplyAgent();
const browser = await launchBrowser();
const results = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function allowed(url) {
  if (!hosts.length) return true;
  const host = new URL(url).hostname.toLowerCase();
  return hosts.some(entry => host === entry || host.endsWith('.' + entry));
}

async function open(recipe) {
  const { url, account } = recipe;
  const page = await browser.newPage();
  await page.goto(url);
  let state = await page.evaluate(inspectPage, null);
  if (state.signIn && accountEmail && new URL(url).hostname === accountHost && account?.mode === 'managed' && account.loginUrl) {
    await page.goto(account.loginUrl);
    const login = await page.evaluate(inspectAccountPage, account.success ?? null);
    if (login.stage !== 'sign_in' || login.challenge.length || new URL(login.url).origin !== new URL(account.loginUrl).origin) {
      return { page, state };
    }
    const filled = await page.evaluate(fillAccountForm, { email: accountEmail, password: accountPassword,
      name: args['account-name'] || '', first: '', last: '' });
    if (filled.missing.length || !await page.evaluate(submitAccountForm)) return { page, state };
    await wait(1200);
    await page.goto(url);
    state = await page.evaluate(inspectPage, null);
  }
  return { page, state };
}

for (const id of store.ids()) {
  if (limit && results.length >= limit) break;
  const recipe = store.get(id);
  if (!recipe?.reviewed || recipe.policy?.submission === 'student') continue;
  if (!allowed(recipe.url)) continue;
  const result = { id, url: recipe.url, status: 'ok' };
  try {
    const { page, state } = await open(recipe);
    if (new URL(state.url).origin !== new URL(recipe.url).origin && !state.signIn) {
      throw new Error('The form redirected away from its reviewed origin.');
    }
    if (state.signIn) result.status = 'account_required';
    else if (state.challenge.length) { result.status = 'challenge'; result.challenge = state.challenge; }
    else if (schemaFingerprint(state) === recipe.reviewed.schema) result.status = 'ok';
    else {
      const repaired = await agent.repairStep({ inspection: state, recipe, stepIndex: 0,
        packetStep: { items: recipe.steps[0].fields.map(field => ({ selector: field.selector, type: field.type,
          label: field.label, value: field.value ?? '', document: field.document })) } });
      result.missing = repaired.missing;
      result.changes = repaired.changes;
      if (repaired.ok) {
        result.status = 'repairable';
        if (args.promote || args.repair) {
          const next = agent.repairedRecipe({ recipe, stepIndex: 0,
            step: { fields: repaired.fields, next: repaired.next }, changes: repaired.changes,
            submit: repaired.submit, schema: repaired.schema });
          if (args.promote) store.save(id, next);
          else store.saveCandidate(id, next);
          result.wrote = args.promote ? id + '.json' : id + '.candidate.json';
        }
      } else {
        result.status = 'drifted';
      }
    }
    await page.evaluate(() => window.close?.()).catch(() => {});
  } catch (error) {
    result.status = 'error';
    result.error = String(error.message).slice(0, 300);
  }
  results.push(result);
  if (!args.json) {
    const detail = result.status === 'ok' ? '' : ' ' + (result.missing?.map(item => item.label).join(', ')
      || result.error || result.challenge?.join(', ') || '');
    console.log(result.status.padEnd(16), result.id + detail);
  }
}
await browser.close().catch(() => {});

const summary = {
  checked: results.length,
  ok: results.filter(item => item.status === 'ok').length,
  repairable: results.filter(item => item.status === 'repairable').length,
  drifted: results.filter(item => ['drifted', 'error', 'challenge', 'account_required'].includes(item.status)).length,
  at: new Date().toISOString(),
  results,
};
if (args.json) console.log(JSON.stringify(summary, null, 2));
else console.log(`\n${summary.ok}/${summary.checked} current, ${summary.repairable} repairable, ${summary.drifted} need attention`);
process.exitCode = summary.drifted || (summary.repairable && !args.promote) ? 1 : 0;
