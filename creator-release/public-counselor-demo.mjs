import { awardAmount } from './public-scholarship-layout.mjs';

export const counselorDemoPath = '/scholarships/counselor-search';
export const counselorCatalogPath = counselorDemoPath + '/awards.json';

const fields = [
  'id', 'name', 'description', 'country', 'countries', 'region', 'levels', 'educationUnrestricted', 'gpa',
  'field', 'fields', 'exactStudyFields', 'conditions', 'tags', 'format', 'audienceLabels', 'requiresEligibilityReview',
  'deadline', 'deadlineAt', 'deadlineTimeZone', 'deadlineLabel', 'deadlineAvailability', 'deadlineStatus', 'lateConsiderationTermStart',
  'requiredResidence', 'requiredStudyProvinces', 'requiredSchoolYears', 'requiredHighSchoolGraduationYear',
  'requiredMilitaryConnection', 'admissionConsideration', 'verifiedEligibility', 'noEssay', 'essayRequired',
];

const pick = (object, keys) => Object.fromEntries(keys.filter(key => object[key] !== undefined).map(key => [key, object[key]]));

export function counselorPublicCatalog(openAwards, sponsorUrl) {
  return openAwards.map(award => ({
    ...pick(award, fields),
    sourceUrl: award.url,
    sourceVerifiedAt: award.checked,
    rulesUrl: sponsorUrl(award.rulesUrl) || undefined,
    amountLabel: awardAmount(award),
    ...(award.essayRequirements ? { essayRequirements: true } : {}),
    ...(award.counselorIncome ? { counselorIncome: {
      ...pick(award.counselorIncome, ['maximum', 'text']), url: sponsorUrl(award.counselorIncome.url) || undefined,
    } } : {}),
    ...(award.requiredSchool ? { requiredSchool: pick(award.requiredSchool, ['name', 'aliases']) } : {}),
    ...(award.prospective ? { prospective: pick(award.prospective, ['only', 'levels', 'fields', 'schoolYears']) } : {}),
    ...(award.verifiedCountyPaths ? { verifiedCountyPaths: award.verifiedCountyPaths.map(path => pick(path, ['residence', 'study'])) } : {}),
  }));
}

export function counselorDemoPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Counselor scholarship search | AwardMaxxing</title>
  <link rel="icon" href="/favicon.ico?v=2">
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/home-assets/counselor-demo.css">
  <script type="module" src="/home-assets/counselor-demo.mjs"></script>
</head>
<body class="publicCounselor">
  <header class="publicCounselorNav">
    <a class="brand" href="/"><img src="/mark.png" width="26" height="26" alt="">AwardMaxxing</a>
    <nav aria-label="Main"><a class="textLink" href="/scholarships">Scholarships</a><a class="button outline" href="/login">Sign in</a></nav>
  </header>
  <main class="counselorSearch publicCounselorMain">
    <h1>Counselor scholarship search</h1>
    <div data-counselor-demo data-catalog="${counselorCatalogPath}">
      <p role="status" data-catalog-status>Loading open scholarships…</p>
      <a class="textLink" href="${counselorDemoPath}" data-catalog-retry hidden>Try again</a>
      <noscript><p>Enable JavaScript to run the counselor search. <a class="textLink" href="/scholarships">Browse open scholarships</a>.</p></noscript>
    </div>
  </main>
</body></html>`;
}
