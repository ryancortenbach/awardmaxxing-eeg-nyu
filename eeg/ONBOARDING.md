# AwardMaxxing demo guide

## Run the dashboard locally

Use Node.js 26. Run `npm ci` and `npm run eeg:dashboard`, then open [Home](http://127.0.0.1:55246/dashboard).

1. Select **View more** in **Closing soon** to expand a deadline, or search under **Scholarships**.
2. Choose **Apply** on the RevPart scholarship. Review the sample answers and select **Submit rehearsal**.
3. Select **Return to dashboard** to see the practice entry under **Recent activity**.

Local mode gives you a sample Pro profile and keeps bookmarks and receipts in memory. Restarting the server clears them. This mode skips checkout and makes no requests to String or the scholarship sponsor.

## Try the hosted sandbox

Start with [onboarding](https://awardmaxxing-eeg-nyu.netlify.app/onboarding). Use fictional answers. For [demo sign-in](https://awardmaxxing-eeg-nyu.netlify.app/login), enter `student@example.test` and select **Open preview inbox** to get your code. The [checkout page](https://awardmaxxing-eeg-nyu.netlify.app/plans?onboarding=1) offers two one-time Whop sandbox plans, $9.99 for one week and $39.99 for four months. The weekly plan has been tested end to end.

Open the [dashboard](https://awardmaxxing-eeg-nyu.netlify.app/dashboard) in the same browser profile. The sandbox uses a sample student. Production accounts, email, documents, and some account tools are unavailable.

1. Find the $2,500 RevPart 2027 STEM Scholarship in **For you**. It stays visible through December 31, 2026, New York time.
2. Allow pop-ups and select **Apply** with an active sandbox pass. String opens the sponsor form, goes offline, and fills 17 fields with fictional answers.
3. Select **Submit rehearsal** to save a test receipt, then **Return to dashboard**. The receipt appears under **Recent activity** and adds nothing to the funding total. No application reaches the sponsor.

Wait at least ten seconds between rehearsals. Repeating a receipt request does not create a duplicate.

## Check the scholarship source

Discovery runs separately from the dashboard. Opening the [discovery page](https://awardmaxxing-eeg-nyu.netlify.app/presenter#discover) with an active sandbox pass starts a live session that uses String and Netlify credits. External sites must be available.

String reads a public [College Prep Corner post](https://www.facebook.com/groups/464521053568028/posts/29183140804612670/) without signing in and follows the [RevPart link](https://revpart.com/scholarship/) if present. The demo uses a preselected post and scholarship. AI extracts the eligibility details and deadline, and the server compares the date with the sponsor’s text. Opening the dashboard never triggers this lookup.

## Configure the hosted preview

- Build with Node.js 26, `npm ci`, and `node eeg/build.mjs`. Publish only `.data/eeg-public` as static content. Netlify Server handles the API and Netlify Blobs stores session data.
- Set `EEG_PREVIEW_ORIGIN` to `https://preview--awardmaxxing-eeg-nyu.netlify.app`. With Whop in sandbox mode, the main demo URL also works. Use the same hostname throughout a session because the browser keeps separate cookies for each host. Enable Netlify AI Gateway.
- Set `STRING_API_KEY`, `WHOP_ENVIRONMENT=sandbox`, `WHOP_ACCOUNT_ID`, `WHOP_API_KEY`, and `WHOP_WEBHOOK_SECRET` on the server only.
- Register the HTTPS callback at `/eeg/whop/webhook`. A signed `payment.succeeded` event must match the pending order, account, checkout, price, and currency. A redirect alone cannot unlock Pro.

## Test locally

| Command | Purpose |
| --- | --- |
| `node --test eeg/*.test.mjs` | Run isolated tests. |
| `npm run onboarding` | Test onboarding on port 55240. |
| `npm run eeg` | Test the weekly plan on port 55241 without an external payment. |
| `npm run eeg:whop` | Test Whop on port 55242 with a sandbox callback relay and an ignored `.env.eeg` file. |
| `npm run eeg:discover` | Run a separate source check. Keep the resulting lead file private. |

Local modes use separate session cookies and data directories. The String rehearsal requires the hosted server. Leave `EEG_APPLICATION_BROWSER` unset for the demo. The `string` setting is for separately approved HTTPS application jobs.
