# AwardMaxxing

AwardMaxxing helps students find scholarships that fit their profile, check deadlines, and prepare an application for review.

[Try AwardMaxxing on Netlify](https://awardmaxxing-eeg-nyu.netlify.app/) · [Watch the three-minute EEG/NYU demo](https://drive.google.com/file/d/11c9920YRgXX7Uh3I7kf9EefIJMmY9siq/view?usp=drive_link) · [Setup guide](eeg/ONBOARDING.md)

## Follow one scholarship from discovery to application

The demo follows the $2,500 RevPart STEM Scholarship. A student can see the award on their dashboard, check the requirements, and review a filled application before deciding what to send.

| Step | How the demo works |
| --- | --- |
| Find the award | [String Browser](eeg/roundup.mjs) follows a scholarship link from a public post to the sponsor’s website. |
| Check the deadline | [Netlify AI Gateway](eeg/roundup.mjs) helps extract the award details. The server checks the deadline against the sponsor’s text. |
| Match the student | The [dashboard](eeg/site.mjs) ranks eligible awards using the student’s profile and highlights upcoming deadlines. |
| Unlock Pro | [Whop](eeg/whop.mjs) handles sandbox checkout. The server verifies the payment event before granting access. |
| Review the application | [String Browser](eeg/rehearsal.mjs) takes the form offline before filling it with sample answers. The student can save a practice receipt. |

The discovery sequence is recorded separately. The dashboard includes the example award so you can try the walkthrough without launching a browser session. No application goes to the sponsor.

## Try the dashboard locally

Use Node.js 26 and npm. From the repository root, run

```sh
npm ci
npm run eeg:dashboard
```

Open [Home](http://127.0.0.1:55246/dashboard). Select **View more** under **Closing soon**, or browse **Scholarships**. Choose **Apply** on RevPart to review the sample answers and save a practice receipt.

Local mode starts with a sample Pro profile. It skips checkout, requires no API keys, and clears the session when the server restarts.

For sandbox checkout, browser sessions, and tests, see the [setup guide](eeg/ONBOARDING.md).
