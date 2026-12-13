import { cp, copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { load } from 'cheerio';

const out = '.data/eeg-public/';
await rm(out, { recursive: true, force: true });
await mkdir(out + 'dashboard/tools', {recursive:true});
await mkdir(out + 'upgrade', {recursive:true});
await mkdir(out + 'onboarding/ai', {recursive:true});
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
// Keep navigation inside the routes served by the demo.
const $ = load(home);
$('a[href="/login"]').attr('href','/dashboard').text('Demo dashboard');
$('a[href="/onboarding"]').eq(1).find('span').first().text('Try the demo');
$('[data-home-administrator-option]').parent().remove();
const groups = $('[data-home-footer] h3');
function demoLinks(index, title, links) {
  const heading = groups.eq(index).text(title);
  const list = heading.next('ul');
  const template = list.children('li').first().clone();
  list.empty();
  for (const [href,label] of links) {
    const item = template.clone();
    item.find('a').attr('href',href).text(label);
    list.append(item);
  }
}
demoLinks(0, 'Student demo', [['/onboarding','Get started'],['/dashboard','Dashboard'],
  ['/dashboard/search','Browse scholarships'],['/plans?onboarding=1','Test checkout']]);
demoLinks(1, 'EEG / NYU', [['https://github.com/ryancortenbach/awardmaxxing-eeg-nyu','Project guide'],
  ['https://drive.google.com/file/d/11c9920YRgXX7Uh3I7kf9EefIJMmY9siq/view?usp=drive_link','Watch the demo']]);
$('[data-home-footer] a[href="/dashboard/profile"]').closest('li').remove();
await writeFile(out + 'index.html',$.html());
const symbols = Array.from((await html('onboarding-choice-icons.svg')).matchAll(/<symbol id="study-(?:us|ca|other|unsure)"[\s\S]*?<\/symbol>/g), m=>m[0]).join('\n');
const intro = (await html('onboarding-start.html')).replace('{{onboardingSymbols}}',()=>symbols)
  .replace('I already have an account', 'Demo sign-in · Use student@example.test')
  .replace('How would you like to get started?', 'Try the demo with fictional answers')
  .replace('{{canonical}}','/onboarding').replace('{{siteIdentity}}','{}').replace(/\{\{\w+\}\}/g,'');
await writeFile(out+'onboarding.html',intro);
await writeFile(out+'onboarding/ai.html',intro);
await writeFile(out+'onboarding/ai/review.html',intro);
await writeFile(out+'login.html',(await html('account-entry.html'))
  .replace('Sign in to your scholarship dashboard.', 'Use student@example.test and open the preview inbox for your code.')
  .replace('you@email.com','student@example.test'));
for (const name of ['privacy','terms','refund-policy']) {
  await copyFile('public/'+name+'.html',out+name+'.html');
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
