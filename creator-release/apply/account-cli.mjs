// Reads a sponsor's account pages without creating anything.
//
//   node apply/account-cli.mjs inspect https://portal.example/users/sign_up
//   node apply/account-cli.mjs preflight https://portal.example/users/sign_in https://portal.example/users/sign_up
//
// `inspect` prints what the page asks for: the stage it looks like, every visible
// field with its label and autocomplete, password and code counts, a challenge, and
// the sign-up or sign-in link. `preflight` does both pages and says whether the
// account block in a recipe has the right shape. Nothing is typed, clicked or sent.
import { launchBrowser } from './cdp.mjs';
import { inspectAccountPage } from './page.mjs';
import { accountHost } from './accounts.mjs';

const [command, ...urls] = process.argv.slice(2);
const usage = `Usage:
  node apply/account-cli.mjs inspect <signup-or-login-url>
  node apply/account-cli.mjs preflight <login-url> <signup-url>`;

if (!['inspect', 'preflight'].includes(command) || !urls.length) {
  console.log(usage);
  process.exit(1);
}

function brief(state) {
  return {
    url: state.url,
    stage: state.stage,
    heading: state.heading,
    passwords: state.passes,
    codeFields: state.codeFields,
    challenge: state.challenge,
    signupHref: state.signupHref,
    loginHref: state.loginHref,
    resetHref: state.resetHref,
    fields: state.controls.map(control => ({ type: control.type, label: control.label, name: control.name,
      hint: control.hint, required: control.required })),
    message: state.message.slice(0, 300),
  };
}

const browser = await launchBrowser({ headless: process.env.AWARD_APPLY_HEADED !== '1' });
try {
  const pages = [];
  for (const url of urls) {
    if (!/^https?:\/\//.test(url)) throw new Error('Use an http(s) address: ' + url);
    const page = await browser.newPage();
    await page.goto(url);
    pages.push(brief(await page.evaluate(inspectAccountPage)));
  }
  const report = command === 'inspect' ? pages[0] : {
    host: accountHost(urls[0]),
    login: pages[0],
    signup: pages[1] ?? null,
  };
  if (command === 'preflight') {
    const problems = [];
    if (report.login.stage !== 'sign_in' && report.login.stage !== 'signed_in') {
      problems.push('The login page did not look like a sign-in form (stage: ' + report.login.stage + ').');
    }
    if (!report.signup) problems.push('No sign-up URL was given.');
    else if (report.signup.stage !== 'sign_up' && report.signup.stage !== 'signed_in') {
      problems.push('The sign-up page did not look like a sign-up form (stage: ' + report.signup.stage + ').');
    }
    if (report.signup && report.signup.passwords < 1) problems.push('The sign-up page has no password field.');
    if (report.login.challenge.length || report.signup?.challenge.length) {
      problems.push('A verification challenge is present: ' + [...report.login.challenge, ...(report.signup?.challenge ?? [])].join(', ') + '.');
    }
    report.problems = problems;
    report.recipe = {
      mode: problems.length ? 'student' : 'managed',
      signupUrl: urls[1] ?? '',
      loginUrl: urls[0],
      verify: report.login.codeFields || report.signup?.codeFields ? 'code' : 'unknown',
    };
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close().catch(() => {});
}
