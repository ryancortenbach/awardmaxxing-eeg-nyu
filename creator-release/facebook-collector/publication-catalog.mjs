import { statSync } from 'node:fs';
import { readFacebookScholarships } from './public-catalog.mjs';
import { sponsorCycleReviewDate, sponsorCycles } from './publication-sponsor-cycles.mjs';

// Promote reviewed cycles by ID. The inventory retains local eligibility, leads, and upcoming awards.
const reviewedCycles = new Set([
  'kitchen-cabinet-kings-entrepreneur-2026',
  'badcredit-wealth-wise-2026',
  'deca-student-scholarship-program-2027',
  'lagrant-undergraduate-2027',
  'lagrant-graduate-2027',
  'arrl-foundation-scholarship-program-2027',
  'elks-national-foundation-legacy-2027',
  'burress-underdog-spring-2027',
  'space-to-succeed-fall-2026',
  'afsa-high-school-scholarship-fall-2026',
  'thedream-us-national-scholarship-2027-2028',
  'scholarships360-outstanding-undergraduate-2026',
  'elie-wiesel-prize-in-ethics-2027',
  'boston-university-presidential-scholarship-fall-2027',
  'magpie-scholarship-2027',
  'simmons-distinguished-scholar-fall-2027',
  'captrust-fall-2026',
  'unigo-education-matters-2026',
  'naca-alan-davis-2026',
  'digital-responsibility-technology-addiction-2027',
  'digital-responsibility-e-waste-2027',
  'digital-responsibility-digital-privacy-2027',
  'revpart-stem-2027',
  'gen-kelly-tanabe-fall-2026',
  'cooke-undergraduate-transfer-2027',
  'ushli-juan-andrade-2027',
  'samuel-huntington-public-service-2027',
  'aapt-barbara-lotze-2026',
  'npc-julie-schoo-diversity-2027',
  'npc-richard-zimmerman-2027',
  'scholarship-america-essential-visionaries-fund-2027',
  'science-ambassador-scholarship-2027',
  'cirkled-in-no-sweat-scholarship-q4-2026',
  'architects-foundation-next-generation-undergraduate-2027',
  'architects-foundation-next-generation-graduate-2027',
  'architects-foundation-payette-sho-ping-chin-2027',
  'aacn-professional-nursing-december-2026',
  'naca-silver-anniversary-2026',
]);
const schools = new Map([
  ['boston-university-presidential-scholarship-fall-2027', { name: 'Boston University', slug: 'boston-university', aliases: [] }],
  ['simmons-distinguished-scholar-fall-2027', { name: 'Simmons University', slug: 'simmons', aliases: [] }],
]);
const campus = (name, slug, aliases = []) => ({ name, slug, aliases });
const vermont = { region: 'Vermont', requiredResidence: ['VT'] };
const florida = { region: 'Florida', requiredResidence: ['FL'] };
const regionalCycles = new Map([
  ['clifton-chenier-memorial-scholarship-spring-2027', {
    region: 'University of Louisiana at Lafayette',
    requiredSchool: campus('University of Louisiana at Lafayette', 'ul-lafayette', ['UL Lafayette']),
  }],
  ['university-nevada-reno-nevada-first-year-merit-2027', {
    region: 'Nevada', requiredResidence: ['NV'],
    requiredSchool: campus('University of Nevada, Reno', 'university-of-nevada-reno', ['UNR']),
  }],
  ['k-state-salina-k-aires-trailblazers-2027', {
    region: 'K-State Salina, Kansas', deadlineLabel: 'Admission deadline',
    requiredSchool: campus('Kansas State University Salina', 'k-state-salina',
      ['K-State Salina', 'Kansas State University at Salina', 'Kansas State University Polytechnic Campus']),
  }],
  ['florida-bright-futures-class-of-2027', florida],
  ['florida-elks-valentine-bates-hope-2027', florida],
  ['utah-promise-fall-2027', {
    region: 'Utah', requiredResidence: ['UT'], deadlineLabel: 'Admission application deadline',
    requiredSchool: campus('University of Utah', 'university-of-utah'),
  }],
  ['uncf-fidelity-bachelors-2027-2028', {
    region: '12 participating states and Washington, D.C.',
    requiredResidence: ['CO', 'DC', 'FL', 'KY', 'MA', 'NC', 'NH', 'NJ', 'NM', 'OH', 'RI', 'TX', 'UT'],
  }],
  ['wsuaa-scholarships-2027-2028', {
    region: 'Washington State University',
    requiredSchool: campus('Washington State University', 'washington-state-university',
      ['Pullman', 'Vancouver', 'Tri-Cities', 'Spokane', 'Everett', 'Global Campus'].map(location =>
        'Washington State University ' + location)),
  }],
  ['lamar-smith-hutson-scholars-2027-2028', {
    region: 'Texas', requiredResidence: ['TX'],
    requiredSchool: campus('Lamar University', 'lamar-university'),
  }],
  ['illinois-state-fell-scholarship-fall-2027', {
    region: 'Illinois State University',
    requiredSchool: campus('Illinois State University', 'illinois-state'),
  }],
  ['wise-women-stem-excel-2026', { region: 'Washington', requiredResidence: ['WA'] }],
  ['ohio-township-association-2027', { region: 'Ohio', requiredResidence: ['OH'] }],
  ['fleet-fuels-schaeffer-oil-diesel-scholarship-2027', {
    region: 'Portland Community College, Oregon',
    requiredSchool: campus('Portland Community College', 'portland-community-college'),
  }],
  ['vsac-state-grange-eaf-2027-28', vermont],
  ['vsac-vpa-erwin-bugbee-2027-28', vermont],
  ['vsac-vpa-gaiotti-west-2027-28', vermont],
  ['vsac-vpa-george-whitney-2027-28', vermont],
  ['vsac-vpa-herbert-fullam-2027-28', vermont],
  ['vsac-vpa-john-king-2027-28', vermont],
  ['vsac-vpa-raymond-mooney-2027-28', vermont],
]);
const publishedRegions = new Set(['United States', 'United States and U.S. territories']);
const easternDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' });
const titleKey = name => name.normalize('NFKC').toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim();

function approvedCycle(award) {
  if (!award.deadline || !award.levels.length) return false;
  const sponsor = sponsorCycles.get(award.id);
  if (sponsor) return sponsor.source === award.sourceUrl && sponsor.applicationUrl === award.application.url && sponsor.region === award.region &&
    sponsor.deadline === award.deadline && sponsor.deadlineAt === award.deadlineAt;
  const regional = regionalCycles.get(award.id);
  return regional ? regional.region === award.region : reviewedCycles.has(award.id) && publishedRegions.has(award.region);
}

export function facebookPublicationSource(path) {
  let stamp, cached = [];
  return (now = new Date()) => {
    try {
      const { ino, mtimeMs, size } = statSync(path);
      const nextStamp = [ino, mtimeMs, size, easternDate.format(now)].join(':');
      if (nextStamp !== stamp) {
        cached = readFacebookScholarships(path, now).filter(approvedCycle).map(award => {
          const sponsor = sponsorCycles.get(award.id);
          if (sponsor) {
            const { source, applicationUrl, instructions, ...review } = sponsor;
            return { ...award, ...review, sourceVerifiedAt: sponsorCycleReviewDate,
              tags: [...new Set([...(review.levels ?? award.levels), award.region, ...(review.fields ?? [])])],
              application: { ...award.application, instructions }, manualReason: instructions,
              status: 'Sponsor requirements reviewed' };
          }
          const regional = regionalCycles.get(award.id);
          const requiredSchool = regional?.requiredSchool ?? schools.get(award.id);
          const sourceName = new URL(award.sourceUrl).hostname.replace(/^www\./i, '');
          // Keep the sponsor’s published payment terms. Only fixed amounts count toward the match estimate.
          const amountLabel = award.amountLabel || undefined;
          const amount = !amountLabel || /^\$[\d,]+$/.test(amountLabel) ? award.amount : 0;
          return { ...award, amount, amountLabel, sourceName, sourceVerifiedAt: award.checkedAt,
            ...(requiredSchool ? { requiredSchool } : {}),
            ...(regional?.requiredResidence ? { requiredResidence: regional.requiredResidence } : {}),
            ...(regional?.deadlineLabel ? { deadlineLabel: regional.deadlineLabel } : {}),
            status: 'Sponsor requirements reviewed' };
        });
        stamp = nextStamp;
      }
      return cached.filter(award => !award.deadlineAt || Date.parse(award.deadlineAt) > now.getTime());
    } catch {
      stamp = undefined;
      cached = [];
      return cached;
    }
  };
}

export function mergeFacebookPublication(catalog, inventory, now = new Date()) {
  const ids = new Set(catalog.map(award => award.id));
  const today = easternDate.format(now);
  const titles = new Set(catalog.filter(award => award.sourceUrl && !award.discoveryStale &&
    (award.deadlineAt ? Date.parse(award.deadlineAt) > now.getTime() : award.deadline >= today))
    .map(award => titleKey(award.name)));
  const added = inventory.filter(award => {
    const title = titleKey(award.name);
    if (ids.has(award.id) || titles.has(title)) return false;
    ids.add(award.id);
    titles.add(title);
    return true;
  });
  return [...catalog, ...added];
}
