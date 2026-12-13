# AwardMaxxing EEG/Hack preview

## Local recording

Run `npm ci` and `npm run eeg:dashboard`, then open [Home](http://127.0.0.1:55246/dashboard). The local dashboard uses a sample Pro profile and in-memory bookmarks. Use **View more** in Closing soon to expand the deadline, or search under **Scholarships**. Click **Apply** on RevPart to review fictional answers and save a practice receipt. This local recording mode skips checkout and makes no requests to String or the sponsor. Restarting the server clears the practice session.

## Hosted sandbox

Open the [dashboard](https://preview--awardmaxxing-eeg-nyu.netlify.app/dashboard) in the Chrome profile used for the Whop test purchase. This is a separate Netlify site. The public home page, [onboarding](https://preview--awardmaxxing-eeg-nyu.netlify.app/onboarding), [paywall](https://preview--awardmaxxing-eeg-nyu.netlify.app/plans?onboarding=1) and dashboard use the website's templates, styles and assets. Use fictional profile answers and a .test email only. The hosted dashboard uses a sample student. Production accounts, mail, documents and many account tools are unavailable.

## Live walkthrough

1. Open Home. The $2,500 RevPart 2027 STEM Scholarship is already in **For you** through December 31, 2026, New York time. Reloading keeps the card. There are no discovery shortcuts or presenter controls on Home.
2. Click **Apply** on the card in a sandbox Pro session. Allow pop-ups for the preview. String opens the sponsor form, goes offline before data entry and fills 17 fields for a fictional student. It cannot submit to the sponsor.
3. Click **Submit rehearsal** and show the test receipt. Choose **Return to dashboard**. The latest practice entry appears under **Recent activity** on Home and does not count toward funding. Reopening **Apply** starts another rehearsal. Wait at least ten seconds between starts. Repeating the same receipt request does not create another entry.

## Separate video footage

Show scholarship discovery only in the edited video. The [operator recording page](https://preview--awardmaxxing-eeg-nyu.netlify.app/presenter#discover) starts a live session when opened separately in an unlocked preview browser. String reads a public [College Prep Corner post](https://www.facebook.com/groups/464521053568028/posts/29183140804612670/) and follows the [RevPart link](https://revpart.com/scholarship/) if present. This lookup does not sign into Facebook. The AI extracts eligibility and the deadline. The server checks the date against the sponsor's words. The target and scholarship are preselected. The dashboard is independent of this recording and never initiates the lookup.

Live sessions use String and Netlify credits and depend on the external sites being available.

## Access and billing

A new browser session requires the Whop sandbox paywall for Apply and the separate recording page. The hosted plan options are a one-time $9.99 week and $39.99 four months. No renewal. Only the weekly checkout was exercised end to end. A signed payment.succeeded webhook must match a pending order, account, checkout, price and currency. The redirect alone does not grant access. Do not clear the presentation profile's cookies during the demo.

The build uses Node 26, npm ci and node eeg/build.mjs. Only .data/eeg-public is published as static content. Netlify Server handles the API and Netlify Blobs holds session state. Keep EEG_PREVIEW_ORIGIN set to the exact preview origin. Configure STRING_API_KEY, WHOP_ENVIRONMENT=sandbox, WHOP_ACCOUNT_ID, WHOP_API_KEY and WHOP_WEBHOOK_SECRET only on the server. Enable Netlify AI Gateway. Register the HTTPS callback at /eeg/whop/webhook. Use only the preview alias on the dedicated awardmaxxing-eeg-nyu site.

## Local checks

Run `node --test eeg/*.test.mjs` for isolated tests. Run `npm run onboarding` for the full original local test flow on port 55240 or `npm run eeg` for the local weekly test on port 55241. Local checkout uses no external payment. The optional `npm run eeg:whop` on port 55242 requires a separate sandbox callback relay and ignored .env.eeg file. The local modes use separate session cookies and data directories. The Apply rehearsal requires the hosted server.

`npm run eeg:discover` is an independent local source check. Keep the resulting lead file private. The opt-in EEG_APPLICATION_BROWSER=string setting is for separately approved HTTPS application jobs. Leave it unset for the demo.
