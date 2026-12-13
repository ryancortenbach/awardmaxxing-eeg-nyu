import { readFileSync } from 'node:fs';
import { deadlineLabels, levels } from '../public/catalog.mjs';
import { facebookLink, instant, reviewedAwardWindow, sponsorUrl } from './public-discovery.mjs';

const dateInET = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const clean = value => typeof value === 'string' ? value.trim() : '';
const groupPath = url => new URL(url).pathname.split('/')[2].toLowerCase();
const sponsorApplication = {
  method: 'Sponsor website',
  button: 'Open sponsor application',
  instructions: 'Review the eligibility and apply on the sponsor’s website.',
};
const manualApplications = new Map([
  ['email', {
    method: 'Email',
    button: 'Open application instructions',
    instructions: 'Email your completed materials using the address and instructions on the sponsor’s page.',
  }],
  ['paper', {
    method: 'Paper application',
    button: 'Download application packet',
    instructions: 'Complete the sponsor’s application packet and follow its delivery instructions.',
  }],
]);

export function readFacebookScholarships(path, now = new Date()) {
  let inventory;
  try {
    inventory = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return [];
  }
  if (inventory?.version !== 1 || !Array.isArray(inventory.awards) || !Array.isArray(inventory.reviewedGroups)) return [];
  const today = dateInET.format(now);
  const asOf = now.toISOString();
  const groups = new Map();
  for (const group of inventory.reviewedGroups) {
    const url = facebookLink(group?.url);
    if (group?.public !== true || !url || !/^\d+$/.test(group.id) || !clean(group.name)) continue;
    const aliases = Array.isArray(group.aliases) ? group.aliases.map(alias => facebookLink(alias)).filter(Boolean) : [];
    groups.set(group.id, { name: group.name, url, paths: new Set([url, ...aliases].map(groupPath)) });
  }

  const awards = new Map();
  for (const review of inventory.awards) {
    const id = clean(review?.awardId);
    const title = clean(review?.title);
    const description = clean(review?.eligibility);
    const checkedAt = instant(review?.verifiedAt);
    if (!['verified_open', 'upcoming'].includes(review?.status) || !/^[a-z0-9_-]+$/.test(id) || !title || !description
      || !checkedAt || checkedAt > asOf || !Array.isArray(review.sourcePosts)) continue;
    const window = reviewedAwardWindow(review, today, asOf);
    if (!window || window.expired || window.upcoming || (review.status === 'upcoming' && !window.opensOn)) continue;
    const { deadline, deadlineAt } = window;
    const source = sponsorUrl(review.sourceUrl);
    const application = sponsorUrl(review.applicationUrl);
    if (!source || !application) continue;
    const facebookSources = new Map();
    for (const entry of review.sourcePosts) {
      const group = groups.get(entry?.groupId);
      const postUrl = facebookLink(entry?.postUrl, true);
      if (!group || !postUrl || !group.paths.has(groupPath(postUrl))) continue;
      const originalPostUrl = facebookLink(entry.originalPostUrl, true) === postUrl ? entry.originalPostUrl : null;
      facebookSources.set(postUrl, { group: group.name, groupUrl: group.url, postUrl,
        ...(originalPostUrl ? { originalPostUrl } : {}), relationship: clean(entry.relationship) });
    }
    if (!facebookSources.size) continue;

    const amountLabel = Number.isSafeInteger(review.amount) && review.amount > 0 ? '' : clean(review.amount);
    const dollars = [...amountLabel.matchAll(/\$([\d,]+)/g)].map(match => Number(match[1].replaceAll(',', ''))).filter(Number.isSafeInteger);
    const amount = Math.max(0, ...dollars, Number.isSafeInteger(review.amount) ? review.amount : 0);
    const education = Array.isArray(review.levels) ? levels.filter(level => review.levels.includes(level)) : [];
    const region = clean(review.region) || 'United States';
    const deadlineLabel = Object.hasOwn(deadlineLabels, review.deadlineKind) ? deadlineLabels[review.deadlineKind] : null;
    const { method, button, instructions } = manualApplications.get(review.applicationMethod) ?? sponsorApplication;
    const submitter = clean(review.applicationSubmitter) || 'Student';
    awards.set(id, {
      id, name: title, amount, amountLabel, currency: 'USD', deadline, checkedAt,
      ...(deadlineAt ? { deadlineAt: review.deadlineAt } : {}),
      ...(deadlineLabel ? { deadlineLabel } : {}),
      region, levels: education, country: 'United States', field: '',
      tags: [...education, region], description, documents: [], gpa: 0, requiresEligibilityReview: true,
      sourceName: 'Public Facebook group', sourceUrl: source.href, facebookSources: [...facebookSources.values()],
      application: { url: application.href, method, submitter, button },
      manualReason: clean(review.applicationInstructions) || instructions,
    });
  }
  return [...awards.values()];
}

export function withFacebookScholarships(catalog, facebookAwards) {
  const incoming = new Map(facebookAwards.map(award => [award.id, award]));
  const combined = catalog.map(award => {
    const discovered = incoming.get(award.id);
    incoming.delete(award.id);
    return discovered && award.sourceUrl && award.name === discovered.name
      ? { ...award, facebookSources: discovered.facebookSources } : award;
  });
  return [...combined, ...incoming.values()];
}
