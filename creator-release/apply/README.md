# Apply for me

Submits a student's application on the sponsor's own web form, using the information the student already saved, after the student approves the exact packet.

## Try it

```sh
npm run apply:demo
```

Open [the demo](http://127.0.0.1:4279/dashboard/search), choose **Sandbox Sponsor Scholarship**, then **Apply for me**. **Sandbox Network Scholarship** is a practice copy of the shared form behind the law-firm awards below: the form sits inside a web component and the essay is an uploaded PDF. The demo uses a throwaway in-memory database and a practice sponsor that runs on this computer, so nothing reaches an outside organization. `AWARD_APPLY_SANDBOX=1 npm start` adds the same practice sponsor to the normal app.

## How one application runs

1. **Plan.** `plan(awardId)` builds the packet: every answer, document, and statement the student must agree to, plus a fingerprint of all of it. Anything missing is listed for the student. Nothing is invented.
2. **Approve.** The student sees the packet, ticks each sponsor statement and the authorization, and presses **Apply for me**. The server accepts the run only if the fingerprint still matches.
3. **Open and check.** A private headless Chrome opens the sponsor form. The run stops if the form asks for a sign-in, shows a verification challenge, or no longer matches the reviewed version.
4. **Fill and read back.** Each answer is entered, then read back from the form and compared with the approved value. The browser's own validation must pass.
5. **Submit.** The state is saved as `submitting` before the button is pressed. The run then waits for the sponsor's confirmation and stores it as the receipt, with a screenshot.

**Rehearse** runs steps 1 to 4 and stops. Use it before the first live run of any new recipe.

For a delegated application, enter the delegate’s name and choose **Request applicant review** after preparing the answers. The applicant opens the review link, checks the answers and files for that sponsor, and gives approval. **Open delegate page** opens a separate link that works from another browser profile on this computer. The delegate can check approval, rehearse, submit, and view the resulting receipt. That page shows the award, roles, and status. The answers and documents appear on the applicant review page.

The originating tab also supports **Check approval** and **Submit as**. Changes require a fresh review, and the applicant can withdraw approval until sending starts. Both links use separate keys and expire after 24 hours. The receipt records both roles. The preview is local and access is based on possession of the respective link.

### Dedicated hosted test

Run `node apply/jotform-browser-demo.mjs` to rehearse the exact four-answer synthetic packet on the existing dedicated Jotform form. The demo server uses port 4281 by default. **Request applicant review** and then **Rehearse as delegate** use the same packet approval as the normal flow. No Jotform API key is needed.

The `--send` option enables one authorized delegated send on the same form. The app requires the fixed answers, current applicant approval, and exact Jotform form action before sending. It keeps the job and confirmation in a separate local SQLite journal for duplicate protection across restarts.

## Outcomes

| State | Meaning | Was anything sent? |
| --- | --- | --- |
| `submitted` | The sponsor's confirmation appeared. Receipt and screenshot saved. | Yes, once |
| `rehearsed` | Every answer went in and read back correctly. | No |
| `handoff` | Sign-in or verification challenge. The student finishes on the sponsor's site. | No |
| `blocked` | The sponsor changed the form, or the recipe needs review. | No |
| `failed` | An answer was rejected, a document changed, or the page broke before sending. | No |
| `unconfirmed` | The form was sent but no confirmation appeared, or the app stopped mid-send. | Unknown |

An `unconfirmed` application is never resent automatically. The student checks with the sponsor and answers in the dialog. One live submission per award is enforced by a unique index.

Completed applications appear in **Application progress** with a receipt. Practice sponsor receipts appear in **Test applications**. A previously recorded submission blocks a new send for the same award.

## Real awards: OVC Scholarship Network

61 catalog awards (the law-firm scholarships whose application method is "OVC Scholarship Network") have approved recipes. They all use one shared form platform, so they share one reviewed field table in `ovc.mjs` instead of 61 separate reviews.

```sh
npm run apply:ovc                    # read every network form, write drafts, approve nothing
npm run apply:ovc -- "Your name"     # approve each form the field table fully covers
```

The command opens each sponsor page, follows it to the network form, reads the form (nothing is typed or sent), and writes `apply/recipes/<awardId>.json`. A form with a field that is not in the table stays a `.draft.json` with the reason. Run it again when a new season starts: the form addresses and essay prompts change, and a recipe whose form changed stops with `blocked` until it is regenerated.

What a student provides for these awards:

- **Saved once:** phone, date of birth, city, state, citizenship, year in school, whether they are enrolled, a transcript PDF, and a proof of enrollment PDF.
- **Per award:** the essay as a PDF (the sponsor's prompt is shown), a video link where the sponsor asks for one, and any proof only that sponsor wants (financial need, employment, and similar).
- **Agreed to each time:** the sponsor's publish consent, disclaimer, privacy policy, and eligibility statement, shown word for word.

The newsletter choice is always set to "No, do not subscribe me".

Status on 2026-11-24: all 61 were rehearsed on the sponsors' real forms with made-up sample data (filled, read back, validated, not submitted). No application has been sent to any of them. Sending needs `AWARD_APPLY_LIVE=1`.

Two things to decide before turning live sending on:

- **Sponsor rules.** The sponsor pages and the network's program disclaimers were read on 2026-11-24. They require an original essay and the three statements. They do not say who must press submit, and they do not explicitly permit a service to do it. `policy.submission` is `"agent"` on that reading. Change it in `ovc.mjs` if you decide otherwise.
- **No confirmation number.** The platform shows "We've received your application" and nothing else, so receipts for these awards carry the app's receipt id and a screenshot only.

Not covered: Criminal Justice Scholarship and Dreams Without Borders Scholarship ask for a headshot image, and uploads here are PDF only.

## Recipes

A recipe is the reviewed script for one award, stored as `apply/recipes/<awardId>.json`. An award with no approved recipe keeps the existing **Open provider** route.

```sh
npm run apply:inspect -- <awardId> [formUrl]     # reads the live form, writes <awardId>.draft.json
# edit the draft (see below)
npm run apply:approve -- <awardId> "Your name"   # re-checks the live form and approves
```

Inspecting only loads the sponsor's public page. Nothing is typed or sent.

Before approving, a person must:

- Check every field mapping against the sponsor's page. Each field takes exactly one source: `fact` (from `facts.mjs`), `ask` (a question for the student, saved per award), `value` (a fixed answer), `document`, `consent` (the exact text the student must agree to), or `skip` (optional fields only).
- For `document`, use `resume`, `transcript`, or `enrollment` for files the student saves once, and `upload` for a file that belongs to this award only, such as an essay the sponsor wants as a PDF. Put the sponsor's instructions in `prompt`. Uploads are PDF only, up to 2 MB.
- Read the sponsor's rules and set `policy.submission`. Use `"agent"` only when the rules allow the applicant to authorize someone to send the form. Use `"student"` when the sponsor requires personal submission or certification, and put the reason in `policy.note`.
- Set `success.text` or `success.url` to something that appears only after a real submission. `success.capture` is an optional pattern for the confirmation number.
- Add word limits (`minWords`, `maxWords`) to the statement field, `format` for dates (`MM/DD/YYYY`), phone numbers (`phone:area`, `phone:prefix`, `phone:line`, `phone:dashes`), a state select that lists full names (`state:name`), and a GPA select in tenths (`decimal:1`, cut and never rounded up), and `map` when the sponsor's choices are worded differently from the saved fact.
- A form inside a web component gets selectors like `host >>> #field`: find the host, then look inside its shadow root. The inspector writes these for you.
- For multi-page forms, add one entry in `steps` per page, with `next` set to the button that advances. The inspector only sees the first page.

`apply/recipes/sandbox-sponsor.json` is a complete example produced by this workflow.

## Email updates

Once an application is sent, the sponsor's emails about it (a confirmation, a request for something, a result) are collected onto **Application progress** and turned into a status for that application. This covers applications sent with Apply for me and ones the student recorded as submitted themselves.

| Status | Set by wording such as |
| --- | --- |
| Sponsor confirmed by email | "we have received your application", "thank you for applying" |
| Sponsor asked for something | "additional information", "please upload", "incomplete" |
| Finalist or interview | "finalist", "interview", "next round" |
| Award offered | "congratulations", "you have been selected" |
| Not selected | "regret to inform", "not selected", "unfortunately" |
| Sponsor sent an update | anything else from the sponsor |

How it treats the mailbox:

- **Read only.** It never sends, deletes, labels, or marks anything. Connecting from the app asks Google for the read-only Gmail scope.
- **Narrow.** For each application it searches only for mail from the sponsor's own address or the application platform, or with the award or sponsor name in the subject, dated after the application was sent. It never lists the mailbox.
- **Small.** It keeps the sender, subject, date, and Gmail's short preview. It does not download message bodies or attachments.
- **Fixed rules.** Messages are sorted by wording patterns, not by a model, so a status can be wrong. Each one links to the email in Gmail so the student can read it.

It checks every 15 minutes while the app runs, and when the student presses **Check email now**.

To turn it on, use one of these (both name Google files that stay outside this project):

```sh
AWARD_MAIL_CLIENT=/path/to/google-oauth-client.json npm start   # adds a Connect Gmail button; the student signs in at Google
AWARD_MAIL_TOKEN=/path/to/authorized-user-token.json npm start  # reuses a Google token this computer already has
```

`AWARD_MAIL_CLIENT` is a Google OAuth client of type "Desktop app" with the Gmail API enabled. The connection the app makes is saved as `.data/mail-token.json`, readable by the owner only, and **Disconnect** deletes it. A token file placed or linked at that path works without a restart.

Limits: Gmail only. A sponsor that writes from an unrelated address and never names the award in the subject or preview is not found. When one sender runs several of the student's awards, its mail is matched only if it names the award.

## Guardrails in code

- Recipes can only reference facts listed in `facts.mjs`. Fields asking for a Social Security number, bank details, passwords, and similar are marked restricted and force the student route.
- Hidden fields (spam traps) are never filled.
- Statements are sent exactly as the student saved them. A student can ask for an essay draft (essays.mjs, written by Claude from their saved details only), but a draft is used only after the student edits and approves it.
- Sending to a real sponsor needs `AWARD_APPLY_LIVE=1` and a profile that is not the sample account. Without the switch, real awards can still be rehearsed. The practice sponsor on `127.0.0.1` is always allowed.
- The Chrome instance uses its own temporary profile and is closed after every run. Set `AWARD_APPLY_HEADED=1` to watch it work, or `AWARD_APPLY_CDP_URL` to drive a hosted browser session instead.

## Files

| File | Role |
| --- | --- |
| `system.mjs` | Plan, approval checks, job queue, the run itself, HTTP routes under `/api/apply/` |
| `recipes.mjs` | Recipe drafting, validation, storage, and the form fingerprint |
| `facts.mjs` | The student facts a recipe may use, and value formatting |
| `page.mjs` | Functions that run inside the sponsor page: inspect, fill, read back |
| `cdp.mjs` | Dependency-free Chrome driver |
| `ovc.mjs` | The reviewed field table for the OVC Scholarship Network and the recipe it produces |
| `mail.mjs` | Email updates: read-only Gmail access, matching sponsor mail to applications, and the status rules |
| `sandbox.mjs` | Practice sponsor with normal, verification, two-step, silent, network-style, and managed-account variants |
| `accounts.mjs`, `vault.mjs`, `inbox.mjs` | Managed portal accounts: sign-up, verification, sign-in, credential vault, verification inbox |
| `account-cli.mjs` | Reads a portal's sign-in and sign-up pages for review |
| `agent.mjs` | Maps approved answers onto changed controls; the model is only asked for the unmatched ones |
| `watch.mjs`, `live-check.mjs` | Drift watch and the live-send posture check |
| `cli.mjs`, `demo.mjs` | Recipe authoring commands and the safe demo |
| `apply.test.mjs`, `accounts.test.mjs`, `documents.test.mjs`, `mail.test.mjs` | End-to-end tests against the practice sponsor and account portal, file handling, and email tests against a stand-in for Google |
| `../public/auto-apply.mjs` | The dialog. `app.mjs` loads it from the **Apply for me** button |
| `../public/apply-mail.mjs` | The email updates panel and per-application email status on Application progress |

The only edits outside this folder are small hooks in `server.mjs` (the `apply` option, the `/api/apply/` route, `autoApply`, `applyAccounts` and `applyMail` in `/api/state`, the account key file, the mail settings at startup) and `public/app.mjs` (the button and its action, the email panel and status line, and the Sponsor accounts panel on Application progress).

## Managed sponsor accounts

Some portals put an account in front of the form. AwardMaxxing now runs that step too
(`apply/accounts.mjs`, `apply/vault.mjs`, `apply/inbox.mjs`):

1. **Create.** The student chooses the sponsor account email and approves an exact
   password in the application review. They can enter their own or generate and
   inspect a suggestion. The password is encrypted in the vault and used for the
   sponsor's sign-up after the student approves the application.
2. **Verify.** The student can connect Gmail and explicitly allow verification emails
   for the sponsor account. The runner looks for fresh messages to the chosen address
   from the reviewed sponsor sender. It can enter codes during sign-up and later
   sign-in. When it cannot read an email code, the application keeps the student
   handoff and code field. Other verification methods go to the student.
3. **Sign in again.** Later applications at the same portal sign in with the saved
   account instead of creating a second one. A changed sign-in page, a security step, or
   a missing key is a student step, never a silent re-registration.
4. **Keep it theirs.** The student can reveal the password in the Apply dialog and on
   **Application progress → Sponsor accounts**, copy it, confirm a step they finished,
   or remove the account. The receipt records which account sent the application.

Recipes opt in. A portal that has not been reviewed stays a handoff, even if its page
shows a login box:

```json
"account": {
  "mode": "managed",
  "provider": "AcademicWorks at Example",
  "signupUrl": "https://portal.example/users/sign_up",
  "loginUrl": "https://portal.example/users/sign_in",
  "verify": "code",
  "email": "profile"
}
```

`mode` is `managed`, `student`, or `none`. `verify` is `code`, `link`, or `none`.
`email` is `profile` (the student's own address, default) or `alias` (an alias domain
when `AWARD_ALIAS_DOMAIN` is set, or a plus-address with `AWARD_ALIAS_PLUS=1`).
The domain takes precedence when both are set. This suggests an address before the
student chooses one. The existing account address is reused
for later forms and receipts, including after alias settings change.
The account consent shown with the packet covers creating the account, accepting the
applicant terms, and signing in to send.

`account.verificationSenders` can list reviewed sender domains when the sponsor
sends verification mail from a different domain than its application host. Gmail
requires a student-created read-only OAuth connection and separate permission for
that sponsor and recipient.

Before setting `mode: "managed"` on a real portal, read its two pages without creating
anything:

```sh
node apply/account-cli.mjs preflight https://portal.example/users/sign_in https://portal.example/users/sign_up
```

It prints the detected stage, every visible field, password/code counts, a challenge,
and a draft `account` block with any problems. Nothing is typed or sent.

The review endpoint `GET /api/apply/accounts` lists accounts without passwords;
`GET /api/apply/accounts/<host>/credential` reveals one to the signed-in student.
`POST .../verify` takes a code the student pasted, and `POST .../confirm` records that
they finished the step themselves. Set `AWARD_ACCOUNT_KEY` (32 bytes, hex or base64)
on a server that restores its databases elsewhere, and keep it with the deployment.
With no configured key, the vault uses an `account-key` file beside the student's
database. Restore it separately from SQLite. A lost or unreadable key sends existing
accounts to a student step without starting a new sign-up.

For a loopback UI rehearsal, run `PORT=4401 AWARD_PREVIEW_STATE_DIR=/tmp/am-smoke node reference-preview.mjs`.
The dashboard includes **Sandbox Account Scholarship** and uses only local practice
recipes. The no-inbox path hands off with a code field. A non-local rehearsal with no
active account hands off before opening the sponsor.

## Form drift, repair, and the live loop

A reviewed recipe is a snapshot. Sponsors rename fields, add a question, change a
button, or reword a confirmation. The runner now repairs the common cases instead of
stopping the student:

1. **Structural.** The reviewed selector is still on the page with a compatible type.
2. **Semantic.** The label, fact, options or document type identify the control. The
   matcher knows the usual synonyms (phone/mobile/cell, email/e-mail, first/given,
   last/surname, ZIP/postal).
3. **Model.** Only the fields the first two could not place are sent to a model
   (Anthropic by default, OpenAI when `OPENAI_API_KEY` or `AWARD_AGENT_PROVIDER=openai`
   is set). The model returns selectors only; it never writes a value.

The repair moves the approved answer and any uploaded file to the new selector, updates
the recipe's `reviewed.schema` and `submit`, saves the old script under
`apply/recipes/history/`, and records `form_repaired` and `recipe_saved` in the job.
Every value is still read back from the page. A required question that was not in the
approved packet stops the run with its own label, so the student knows exactly what to
add. The student's approval fingerprint covers the answers, documents, statements and
destination, not the selectors, so a repair does not ask them to approve the same
answers again.

Watch the routes on a schedule:

```sh
npm run apply:watch -- --json            # report only; exit 1 on drift
npm run apply:repair                     # write <id>.candidate.json for repairable forms
npm run apply:watch -- --promote         # replace the reviewed script (old one in history/)
npm run apply:watch -- --account-host=portal.example.org --account-email=test@example.org
```

The watch opens each reviewed recipe, reports `ok`, `repairable`, `drifted`,
`challenge` or `account_required`, and never fills or submits an application. Cron it
daily and alert on a non-zero exit. Report-only and candidate runs exit 1 for
repairable drift. An approved test sign-in uses a single reviewed host and the
`AWARD_WATCH_ACCOUNT_PASSWORD` environment variable.

### Turning on real sends

```sh
AWARD_APPLY_LIVE=1
AWARD_APPLY_HOSTS=dar.academicworks.com,portal.example.org   # optional allowlist
AWARD_APPLY_PAUSED=1                                          # one-switch pause
AWARD_ACCOUNT_KEY=<32 bytes, hex or base64>                   # durable credential key
```
`node apply/live-check.mjs` shows the posture and lists how many external recipes
have an exact reviewed POST receiver. Set `submitTarget` to the verified
`{ "action": "https://portal.example.org/receive", "method": "POST" }` on an
authorized external recipe. Each transmitting intermediate step also needs a
`nextTarget`. The application approval binds these receivers. Rehearsals stay on
loopback or the explicitly configured hosted synthetic test receiver.
List `confirmationOrigins` when the reviewed receipt is served from a different
origin. A later step's recorded schema stays separate from the entry form's schema.

### What this still cannot do

- Portals whose terms require the applicant to own or press the final submit
  (Submittable classic, some AwardSpring tenants) stay `student` even with an account.
- A personal security question, authenticator code, or identity check always hands back
  to the student with the saved sign-in.
- Email-only applications still need the student's mailbox to send. The app can read
  sponsor mail, not send as the student.
- A portal whose sign-up asks for a fact not in `facts.mjs` is a student step that names
  the missing fields.

## Not built yet

- Forms with a verification challenge (reCAPTCHA, hCaptcha, Turnstile). They always hand off to the student.
- A completely new multi-page flow, or a custom widget with no usable label. The repair handles field renames and added required questions; an unfamiliar page still stops with the field name.
- Recipes exist for the practice sponsor, the managed-account practice portal, and the 61 OVC Scholarship Network awards. Every other real award still needs its own review and account preflight, and most cannot be automated yet: 31 use the DAR sign-in portal, about 15 use other applicant-account portals, six sponsors require the applicant to submit personally (the four College JumpStart awards, Herman & Wells, MPOWER), one shows a reCAPTCHA, and a few take applications by email.
- Files larger than 12 MB. The default is still 2 MB; a reviewed recipe can raise it to the sponsor's stated limit, and PDF, PNG, JPEG, and DOCX are accepted. A field can keep several files.
