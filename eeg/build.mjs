import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
const out = '.data/eeg-public/';
await rm(out, { recursive: true, force: true });
await mkdir(out + 'dashboard/tools', {recursive:true});
await mkdir(out + 'upgrade', {recursive:true});
await mkdir(out + 'onboarding', {recursive:true});
// Copy original website assets only. No account database, server code or staff pages.
for (const f of await readdir('public')) {
  if (/\.(css|mjs|ico|png|svg|woff2|webp|mp4)$/.test(f) && !f.startsWith('facebook-ops')) {
    await copyFile('public/' + f, out + f);
  }
}
await cp('public/home-assets', out + 'home-assets', {recursive:true});
const html = name => readFile('public/' + name, 'utf8');
const home = (await html('marketing-home.html')).replaceAll('{{canonical}}','/')
  .replace('{{homeDescription}}','Find scholarships that fit your profile.')
  .replace('{{siteSchema}}','{}').replace('{{socialMetadata}}','');
await writeFile(out + 'index.html',home);
const symbols = Array.from((await html('onboarding-choice-icons.svg')).matchAll(/<symbol id="study-(?:us|ca|other|unsure)"[\s\S]*?<\/symbol>/g), m=>m[0]).join('\n');
const intro = (await html('onboarding-start.html')).replace('{{onboardingSymbols}}',()=>symbols)
  .replace('{{canonical}}','/onboarding').replace('{{siteIdentity}}','{}').replace(/\{\{\w+\}\}/g,'');
await writeFile(out+'onboarding.html',intro);
await writeFile(out+'onboarding/ai.html',intro);
for (const name of ['account-entry','privacy','terms','refund-policy']) {
  await copyFile('public/'+name+'.html',out+(name==='account-entry'?'login':name)+'.html');
}
const plans = (await html('reference-plans.html')).replace('{{guestPlanView}}','');
await writeFile(out + 'plans.html',plans);
await writeFile(out + 'upgrade/trial.html',plans);
for (const path of ['', '/search','/matches','/swipe','/saved','/profile','/applications','/discounts',
  '/tools','/resume','/aid-planner','/essay-library','/tools/application-preparation',
  '/tools/in-depth-profile','/tools/financial-aid','/tools/counselor-search','/notifications']) {
  await copyFile('public/index.html',out+'dashboard'+path+'.html');
}

for (const ext of ['html','mjs']) await copyFile('eeg/presenter.'+ext,out+'presenter.'+ext);
