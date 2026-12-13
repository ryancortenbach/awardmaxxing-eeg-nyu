// Authoring tools for application recipes.
//
//   npm run apply:inspect -- <awardId> [formUrl]   read the live form, write a draft recipe
//   npm run apply:approve -- <awardId> "<reviewer>" re-check the form and approve the edited draft
//   npm run apply:sandbox                           run the practice sponsor by itself
//   npm run apply:ovc -- ["<reviewer>" [awardId]]   every OVC Scholarship Network award at once (see ovc.mjs)
//
// Inspecting only reads the sponsor's public form. Nothing is typed or sent.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { makeCatalog } from '../public/catalog.mjs';
import { launchBrowser } from './cdp.mjs';
import { inspectPage } from './page.mjs';
import { proposeRecipe, recipeFields, schemaFingerprint, validateRecipe } from './recipes.mjs';
import { networkFormLink, networkHost, networkName, networkRecipe } from './ovc.mjs';
import { sandboxAward, sandboxForms, startSandbox } from './sandbox.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const directory = join(root, 'apply/recipes');
const sandboxPort = Number(process.env.AWARD_APPLY_SANDBOX_PORT || '4180');
const [command, awardId, extra] = process.argv.slice(2);

function awards() {
  let discovered = [];
  try {
    discovered = JSON.parse(readFileSync(join(root, '.data/discovered.json'), 'utf8')).records ?? [];
  } catch {}
  return [...makeCatalog(), ...discovered];
}

function findAward(id, url) {
  const award = awards().find(item => item.id === id)
    ?? (sandboxForms[id] ? sandboxAward(id, 'http://127.0.0.1:' + sandboxPort) : null)
    ?? (url ? { id, name: id, sourceUrl: url } : null);
  if (!award) throw new Error('No award with id "' + id + '". Pass the form address as a second argument.');
  return award;
}

async function inspect(url, form) {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.goto(url);
    return await page.evaluate(inspectPage, form ?? null);
  } finally {
    await browser.close();
  }
}

// The practice sponsor only exists while it is running, so start it for sandbox awards.
async function withSandbox(id, work) {
  const sandbox = sandboxForms[id] ? await startSandbox({ port: sandboxPort }).catch(() => null) : null;
  try {
    return await work();
  } finally {
    await sandbox?.close();
  }
}

if (command === 'sandbox') {
  const sandbox = await startSandbox({ port: sandboxPort });
  console.log('Practice sponsor forms:');
  for (const slug of Object.keys(sandboxForms)) console.log('  ' + sandbox.url(slug));
} else if (command === 'inspect' && /^[a-z0-9_-]+$/.test(awardId ?? '')) {
  const award = findAward(awardId, extra);
  const url = extra ?? award.formReview?.formUrl ?? award.application?.url ?? award.sourceUrl;
  if (!url) throw new Error('This award has no form address. Pass it as a second argument.');
  const inspection = await withSandbox(awardId, () => inspect(url));
  const recipe = proposeRecipe(award, inspection);
  mkdirSync(directory, { recursive: true });
  const file = join(directory, awardId + '.draft.json');
  writeFileSync(file, JSON.stringify(recipe, null, 2) + '\n');
  console.log(inspection.title + '\n' + inspection.url + '\n');
  for (const field of recipe.steps[0].fields) {
    const source = field.restricted ? 'RESTRICTED' : field.fact ? 'fact ' + field.fact : field.document ? 'document ' + field.document
      : field.consent !== undefined ? 'consent' : 'ask the student';
    console.log((field.required ? '* ' : '  ') + (field.label || field.selector).slice(0, 60).padEnd(62) + source);
  }
  for (const note of recipe.draftNotes) console.log('\nNote: ' + note);
  console.log('\nDraft written to ' + file);
  console.log('Next: check every mapping against the sponsor page, read the sponsor rules, set policy.submission\n'
    + 'and success, then run: npm run apply:approve -- ' + awardId + ' "Your name"');
} else if (command === 'approve' && /^[a-z0-9_-]+$/.test(awardId ?? '') && extra) {
  const file = join(directory, awardId + '.draft.json');
  if (!existsSync(file)) throw new Error('No draft recipe at ' + file + '. Run apply:inspect first.');
  const { draftNotes, draftSchema, ...recipe } = JSON.parse(readFileSync(file, 'utf8'));
  const problems = validateRecipe(recipe);
  if (!problems.length) {
    const inspection = await withSandbox(awardId, () => inspect(recipe.url, recipe.form));
    const live = new Set(inspection.controls.map(control => control.selector));
    for (const field of recipe.steps[0].fields) {
      if (!live.has(field.selector)) problems.push('"' + (field.label || field.selector) + '" is not on the live form.');
    }
    if (recipe.policy.submission === 'agent' && inspection.challenge.length) problems.push('The form has a verification challenge, so the student must submit.');
    if (recipe.policy.submission === 'agent' && inspection.signIn) problems.push('The form needs a sign-in, so the student must submit.');
    const unlisted = inspection.controls.filter(control => control.visible && control.required
      && !recipeFields(recipe).some(field => field.selector === control.selector));
    for (const control of unlisted) problems.push('Required field "' + control.label + '" is not in the recipe.');
    recipe.reviewed = { by: extra, at: new Date().toISOString(), schema: schemaFingerprint(inspection) };
  }
  if (problems.length) {
    console.error('Not approved:\n' + problems.map(problem => '  - ' + problem).join('\n'));
    process.exit(1);
  }
  writeFileSync(join(directory, awardId + '.json'), JSON.stringify(recipe, null, 2) + '\n');
  rmSync(file);
  console.log('Approved ' + awardId + ' (' + recipe.policy.submission + ' submits). Rehearse it in the app before the first live run.');
} else if (command === 'ovc') {
  // Reads every network form (nothing is typed or sent) and writes its recipe from the one
  // reviewed field table. With a reviewer name, forms the table fully covers are approved.
  const reviewer = awardId;
  const queue = extra ? [findAward(extra)] : awards().filter(award => award.application?.method === networkName && award.sourceUrl);
  const outcomes = [];
  mkdirSync(directory, { recursive: true });
  // The practice copy of the network form only exists while the practice sponsor runs.
  const practice = sandboxForms[extra] ? await startSandbox({ port: sandboxPort }).catch(() => null) : null;
  const browser = await launchBrowser();
  const until = async read => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const found = await read();
      if (found) return found;
      await delay(600);
    }
    return null;
  };
  async function worker() {
    const page = await browser.newPage();
    for (let award = queue.shift(); award; award = queue.shift()) {
      try {
        const local = Boolean(sandboxForms[award.id]);
        if (!local) await page.goto(award.sourceUrl);
        const link = local ? award.sourceUrl : await until(() => page.evaluate(networkFormLink, networkHost));
        if (!link) throw new Error('No network application was found on the sponsor page.');
        await page.goto(link);
        const inspection = await until(async () => {
          const current = await page.evaluate(inspectPage, null);
          return current.form ? current : null;
        });
        if (!inspection) throw new Error('The application did not load.');
        const address = new URL(inspection.url);
        if (!local && (address.host !== networkHost || !/^\/apply\/\d+$/.test(address.pathname))) throw new Error('The application did not load.');
        const { recipe, open } = networkRecipe(award, inspection);
        const approved = Boolean(reviewer) && !open.length && !validateRecipe(recipe).length;
        if (approved) {
          recipe.reviewed = { by: reviewer, at: new Date().toISOString(), schema: schemaFingerprint(inspection) };
          writeFileSync(join(directory, award.id + '.json'), JSON.stringify(recipe, null, 2) + '\n');
          rmSync(join(directory, award.id + '.draft.json'), { force: true });
        } else {
          writeFileSync(join(directory, award.id + '.draft.json'),
            JSON.stringify({ ...recipe, draftNotes: open, draftSchema: schemaFingerprint(inspection) }, null, 2) + '\n');
        }
        outcomes.push({ award, approved, open });
      } catch (error) {
        outcomes.push({ award, approved: false, open: [error.message] });
      }
    }
  }
  try {
    await Promise.all([worker(), worker(), worker(), worker()]);
  } finally {
    await browser.close();
    await practice?.close();
  }
  outcomes.sort((a, b) => a.award.id.localeCompare(b.award.id));
  for (const { award, approved, open } of outcomes) {
    console.log((approved ? 'approved  ' : open.length ? 'draft     ' : 'ready     ') + award.id.padEnd(34) + award.name.slice(0, 44)
      + open.map(reason => '\n            ' + reason).join(''));
  }
  const count = test => outcomes.filter(test).length;
  console.log('\n' + outcomes.length + ' network awards: ' + count(item => item.approved) + ' approved, '
    + count(item => !item.approved && !item.open.length) + ' ready to approve, ' + count(item => item.open.length) + ' need a person.');
  if (!reviewer) console.log('Nothing was approved. Run again with a reviewer name to approve the forms marked ready.');
} else {
  console.log('Usage:\n  node apply/cli.mjs inspect <awardId> [formUrl]\n  node apply/cli.mjs approve <awardId> "<reviewer>"\n'
    + '  node apply/cli.mjs ovc ["<reviewer>"]\n  node apply/cli.mjs sandbox');
  process.exitCode = 1;
}
