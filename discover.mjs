import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { inspectGrantPower } from './grantpower.mjs';
import { brookId, brookSource, inspectBrookApplication } from './brook.mjs';
import { inspectDelegatedAwards } from './delegated-awards.mjs';
import { inspectCanadianAwards } from './canadian-awards.mjs';
import { inspectDarAwards } from './dar-awards.mjs';
import { inspectUcaNursingAwards } from './uca-nursing-awards.mjs';
import { inspectUCalgaryAwards } from './ucalgary-awards.mjs';
import { inspectCampusAwards } from './campus-awards.mjs';
import { crossSchoolAwards } from './reviewed-awards.mjs';
import { ovcReviewedEligibility, ovcSponsorHosts } from './ovc-sources.mjs';

const openScholarships = new URL('https://scholarships.grudged.io/scholarships.json');
const jumpStart = new URL('https://www.jumpstart-scholarship.net/application-us/');
const ovcDirectory = new URL('https://www.ovcscholarshipnetwork.com/scholarships');
const names = { amp: '&', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '–', rsquo: '’', lsquo: '‘' };

function plain(html = '') {
  return html.replace(/<[^>]+>/g, ' ').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, value) => {
    if (value.startsWith('#x')) return String.fromCodePoint(parseInt(value.slice(2), 16));
    if (value.startsWith('#')) return String.fromCodePoint(Number(value.slice(1)));
    return names[value] ?? match;
  }).replace(/\s+/g, ' ').trim();
}

function dateOf(value) {
  const match = value.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?) (\d{1,2}), \d{4}\b/i);
  if (!match) return undefined;
  const date = new Date(match[0] + ' UTC');
  return date.getUTCDate() === Number(match[1]) ? date.toISOString().slice(0, 10) : undefined;
}

function sameOrigin(url, origin, pattern) {
  const target = new URL(url, origin);
  return target.origin === origin.origin && pattern.test(target.pathname) ? target : null;
}

function record({ key, title, deadline, amountLabel, education, description, region, countries, source, target, status }) {
  const iso = dateOf(deadline);
  if (!iso || !title || !description) return null;
  const levels = [];
  if (/undergraduate|college student/i.test(education)) levels.push('Undergraduate');
  if (/\bgraduate\b/i.test(education)) levels.push('Graduate');
  if (/high school/i.test(education)) levels.push('High school');
  if (/adult learner/i.test(education)) levels.push('Continuing or nontraditional');
  const dollars = [...amountLabel.matchAll(/\$([\d,]+)/g)].map(result => Number(result[1].replaceAll(',', '')));
  return {
    id: key, name: title, deadline: iso, amount: Math.max(0, ...dollars), amountLabel, region,
    levels, country: countries[0] ?? '', countries, field: '', gpa: 0, tags: [...levels, ...(region ? [region] : [])],
    description, sourceName: source, sourceUrl: target.href, status, documents: [],
    manualReason: 'Review eligibility, current deadlines, and application requirements on the official provider page.',
  };
}

function httpsLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function isoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const educationLevels = new Map([
  ['high-school-senior', 'High school'], ['undergraduate', 'Undergraduate'], ['community-college', 'Undergraduate'],
  ['graduate', 'Graduate'], ['vocational', 'Trade or vocational'], ['adult-learner', 'Continuing or nontraditional'],
]);
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const reviewedSponsorAwards = [{
  id: 'hw-power-of-listening', name: 'Power of Listening Scholarship', deadline: '2026-11-30', amount: 1000,
  amountLabel: '$1,000', levels: ['High school', 'Trade or vocational', 'Undergraduate', 'Graduate'],
  country: 'United States', countries: ['United States'], field: '', gpa: 3, tags: ['United States', 'GPA 3+'],
  description: 'Herman & Wells asks students to examine how active listening can improve decisions in complex or high-pressure settings.',
  sourceName: 'Herman & Wells', sourceUrl: 'https://hermanwells.com/power-of-listening-scholarship/',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  documents: ['Professional resume', 'Transcript or proof of acceptance, as applicable'],
  essayRequirements: 'Write an original 750 to 1,000 word essay about why professionals’ active listening matters to the people they serve and how it can improve decisions or outcomes in a complex or high-stress setting.',
  application: { method: 'Jotform', submitter: 'Applicant', url: 'https://form.jotform.com/260684962197875' },
  manualReason: 'The sponsor requires the applicant to complete the form and disqualifies essays containing AI writing.',
}, {
  id: brookId, name: 'Brook Church-Koegel Scholarship', deadline: '2026-12-01',
  amount: 1000, amountLabel: '$1,000', levels: ['Undergraduate', 'Graduate'],
  country: 'United States', countries: ['United States'], field: '', gpa: 0, tags: ['Undergraduate', 'Graduate'],
  description: 'A $1,000 tuition award for students enrolled at an accredited U.S. college or university, in any major.',
  sourceName: 'Brook Church-Koegel Scholarship', sourceUrl: brookSource,
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  conditions: ['Applicants must be based in the United States and outside the sponsor’s immediate family or household.',
    'The application closes at 11:59 p.m. Pacific Time. One application per person. The essay must be the applicant’s own work.'],
  documents: [],
  application: { method: 'Sponsor form' },
  manualReason: 'Write the essay yourself. Complete the application and confirm you read the rules and privacy notice on the sponsor’s form.',
}, {
  id: 'jrr-first-generation', name: 'John Ramirez Jr. First Generation Scholarship', deadline: '2026-12-15',
  amount: 1000, amountLabel: '$1,000', levels: ['Undergraduate'],
  country: 'United States', countries: ['United States'], field: '', gpa: 0, tags: ['Undergraduate', 'First-generation'],
  description: 'A one-time $1,000 award for a first-generation student currently enrolled at an accredited U.S. college or university.',
  sourceName: 'John Ramirez Jr. First Generation Scholarship',
  sourceUrl: 'https://johnramirezjrscholarship.com/john-ramirez-jr-scholarship/',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  conditions: ['The applicant’s parents or legal guardians must meet the sponsor’s first-generation definition.'],
  documents: ['Personal essay as a PDF or Word document', 'Personal bio and contact and education details'],
  essayRequirements: 'In 500 to 750 words, describe your path to college as a first-generation student, challenges you have faced, and what the award would help you achieve.',
  application: { method: 'Email', button: 'View email instructions' },
  manualReason: 'Follow the sponsor’s instructions for submitting the application by email.',
}, {
  id: 'nsslha-undergraduate', name: 'National NSSLHA Undergraduate Scholarships', deadline: '2026-12-31',
  amount: 1000, amountLabel: '$500 to $1,000', levels: ['Undergraduate'],
  country: '', countries: [], field: 'Communication Sciences and Disorders', gpa: 3.25,
  tags: ['Undergraduate', 'Communication Sciences and Disorders', 'GPA 3.25+'],
  description: 'National NSSLHA awards four $500 scholarships for sophomores and six $1,000 scholarships for juniors in communication sciences and disorders.',
  sourceName: 'National NSSLHA', sourceUrl: 'https://www.nsslha.org/programs/scholarships',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  conditions: ['Active national membership and a cumulative GPA of at least 3.25. Previous winners are ineligible.'],
  documents: [],
  manualReason: 'The application portal requires the applicant’s ASHA website login.',
  application: { method: 'ASHA application portal', submitter: 'Applicant account required',
    url: 'https://nsslhaprograms.secure-platform.com/a/solicitations/2624/home' },
}, {
  id: 'ncbe-covington-2027', name: 'Joe E. Covington Award for Research on Testing for Licensure',
  deadline: '2026-12-21', amount: 8000, amountLabel: '$8,000 student stipend', levels: ['Graduate'],
  country: '', countries: [], field: '', gpa: 0, tags: ['Graduate', 'Doctoral research', 'Testing and measurement'],
  description: 'NCBE offers a stipend for doctoral research on testing and measurement. The faculty advisor receives a separate stipend.',
  sourceName: 'National Conference of Bar Examiners', sourceUrl: 'https://www.ncbex.org/about/awards/covington-award',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  conditions: ['Applicants must have completed at least one year of doctoral study or be completing their PhD.',
    'A faculty advisor must agree to supervise the research.'],
  documents: ['Student CV', 'Faculty advisor letter of intent', 'Proposal of up to four pages', 'Recent scholarly writing sample', 'Cover letter'],
  application: { method: 'Email', button: 'View call for proposals',
    url: 'https://www.ncbex.org/sites/default/files/2026-11/2027%20Covington%20Award%20Call%20for%20Proposals.pdf' },
  manualReason: 'The current call for proposals gives the email addresses and submission instructions.',
}, {
  id: 'zipit-future-connectivity', name: 'Zipit Future of Connectivity Essay Scholarship', deadline: '2026-11-27',
  amount: 2500, amountLabel: '$2,500', levels: ['Undergraduate', 'Graduate'], country: 'United States',
  countries: ['United States'], gpa: 0, tags: ['Undergraduate', 'Graduate', 'Internet of Things'],
  fields: ['Computer Science', 'Cybersecurity', 'Data Analytics', 'IT Management', 'Network Systems Administration',
    'Software Application Development', 'Business Administration', 'Marketing'],
  description: 'Zipit Wireless awards $2,500 for an original essay about how internet-enabled devices could affect daily life in 2035.',
  sourceName: 'Zipit Wireless', sourceUrl: 'https://www.zipitwireless.com/scholarship',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor',
  conditions: ['Applicants must be based in the United States and attend a U.S. college or university.',
    'The deadline is 11:59 p.m. Eastern Time. Keep your name out of the essay file.'],
  documents: ['Original essay', 'Proof of college acceptance or high school transcript', 'Biography of up to 250 words'],
  application: { method: 'Email', button: 'View email instructions' },
  manualReason: 'The sponsor lists the recipient address and packet requirements on its application page.',
}, {
  id: 'ovc-schwartz-perseverance', name: 'Schwartz Injury Law Perseverance Scholarship', deadline: '2026-11-23',
  amount: 1000, amountLabel: '$1,000', levels: ['Undergraduate', 'Graduate'],
  country: 'United States', countries: ['United States'], gpa: 3, tags: ['United States', 'GPA 3+'],
  description: 'A scholarship for a student who has shown perseverance after a serious injury or health challenge.',
  sourceName: 'Schwartz Injury Law', sourceUrl: 'https://www.schwartzinjurylaw.com/scholarship',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor', requiresEligibilityReview: true,
  conditions: ['Applicants must have overcome a serious injury or medical condition.',
    'Age 18 or older and U.S. citizenship or permanent residency.',
    'Enrollment or intended enrollment at an accredited U.S. college or university for spring 2027.'],
  documents: ['Proof of enrollment', 'Professional headshot', 'Original essay'],
  essayRequirements: 'Write 500 to 1,000 words about the injury or health issue you overcame and how it prepared you for college and your career.',
  selectionTerms: 'The winner must allow the firm to use their name, photo, and essay in its marketing.',
  application: { method: 'OVC Scholarship Network', button: 'Open sponsor application' },
  manualReason: 'Complete the award form linked from the law firm’s scholarship page.',
}, {
  id: 'ovc-behan-military-veteran', name: 'Behan Law Group Military Veteran Scholarship', deadline: '2026-11-23',
  amount: 1000, amountLabel: '$1,000', levels: ['Undergraduate', 'Graduate', 'Trade or vocational'],
  country: 'United States', countries: ['United States'], gpa: 3, tags: ['United States', 'GPA 3+'],
  description: 'A scholarship for U.S. military veterans, current service members, or their children.',
  sourceName: 'The Behan Law Group', sourceUrl: 'https://www.missduiarizona.com/military-veteran-scholarship',
  sourceVerifiedAt: '2026-11-22', status: 'Application dates checked against sponsor', requiresEligibilityReview: true,
  conditions: ['Applicants must be U.S. veterans, current U.S. service members, or their children.',
    'Age 18 or older and enrolled in or accepted to an accredited U.S. college, university, or trade school.',
    'Studies must continue through at least spring 2027.'],
  documents: ['Academic transcript', 'Proof of military service', 'Original essay'],
  essayRequirements: 'Write 500 to 1,000 words on how military service in your life shaped your education and career goals and how you plan to serve your community.',
  selectionTerms: 'The winner must allow the firm to use their name, likeness, and essay in its marketing.',
  application: { method: 'OVC Scholarship Network', button: 'Open sponsor application' },
  manualReason: 'Complete the award form linked from the law firm’s scholarship page.',
}];
const sponsorReviews = new Map([
  ['nv-nevada-womens-fund-scholarships', {
    feedDeadline: '2027-01-05', deadline: '2027-01-03', opens: '2026-10-01',
    name: 'Nevada Women’s Fund Degree Pathway Scholarship',
    conditions: ['Women in northern or rural Nevada, excluding Clark County.', 'An unweighted GPA of 3.0 or higher. Review the sponsor’s enrollment and financial need rules.'],
    documents: ['FAFSA Submission Summary', 'Transcript', 'Nevada ID'],
    gpa: 3,
    application: { method: 'AwardSpring', submitter: 'Applicant account required', url: 'https://nwf.awardspring.com/' },
  }],
  ['us-american-welding-society-scholarships', {
    feedDeadline: '2026-11-30', deadline: '2026-11-30',
    name: 'AWS Welder Training Scholarship', levels: ['Trade or vocational'], amount: 1000, amountLabel: '$1,000 minimum',
    sourceUrl: 'https://www.aws.org/career-resources/students/scholarships/welder-training-scholarship/',
    conditions: ['Welder training certificate programs shorter than two years. Check district residency and remaining funds.'],
    application: { method: 'AWS Foundation scholarship portal', submitter: 'Applicant account required',
      url: 'https://scholarship.aws.org/applications/' },
  }],
  ['us-apia-scholars-scholarship', {
    feedDeadline: '2027-01-15', deadline: '2027-01-15', opens: '2026-11-15',
    sourceUrl: 'https://apiascholars.org/scholarships/',
    conditions: ['High financial need and enrollment or planned enrollment in an undergraduate degree at an accredited U.S. institution.', 'Check the sponsor’s citizenship and residency criteria.'],
    application: { method: 'APIA Scholars application portal', submitter: 'Applicant account required',
      url: 'https://apiascholars.scholarshipapps.org/' },
  }],
  ['us-mpower-global-citizen-scholarship', {
    feedDeadline: '2026-12-31', deadline: '2026-12-31', countries: ['United States', 'Canada'],
    conditions: ['For eligible international and DACA students in full-time degree programs at supported U.S. or Canadian schools.',
      'Check the sponsor’s eligible status and school list for your country of study.'],
    application: { method: 'MPOWER application form', submitter: 'Student must complete and submit' },
    manualReason: 'The sponsor disqualifies applications completed by another person or service.',
  }],
  ['us-nsa-scholarship-foundation-scholarship', { feedDeadline: '2027-05-01', deadline: '2027-05-01', opens: '2027-01-15' }],
]);

export function parseOpenScholarships(dataset, today) {
  if (dataset.meta?.license !== 'CC-BY-4.0' || !Array.isArray(dataset.results) || !dataset.results.length) {
    throw new Error('The open feed is missing its current catalog or CC BY 4.0 license metadata.');
  }
  const records = new Map();
  for (const item of dataset.results) {
    const feedDeadline = item.deadline?.date;
    const candidate = sponsorReviews.get(item.id);
    const review = candidate && [candidate.feedDeadline, candidate.deadline].includes(feedDeadline) ? candidate : undefined;
    const deadline = review?.deadline ?? feedDeadline;
    const opens = review?.opens ?? item.deadline?.opens;
    const sourceUrl = httpsLink(review?.sourceUrl ?? item.provenance?.source_url);
    if (item.status !== 'active' || item.type !== 'scholarship' || !['open', 'upcoming'].includes(item.availability)
      || !isoDate(deadline) || deadline < today || (opens && (!isoDate(opens) || opens > today))
      || (item.availability === 'upcoming' && !opens) || !sourceUrl || !item.name || !/^[a-z0-9-]+$/.test(item.id ?? '')) continue;
    const id = 'open-' + item.id;
    const levels = review?.levels ?? [...new Set((item.eligibility?.education_level ?? []).map(level => educationLevels.get(level)).filter(Boolean))];
    const fields = item.eligibility?.fields_of_study ?? [];
    const residency = item.eligibility?.residency ?? [];
    const conditions = review?.conditions ?? item.eligibility?.other ?? [];
    const region = item.geo?.scope === 'national' ? '' : item.geo?.state;
    const { amount_min: min, amount_max: max, currency: unit } = item.award ?? {};
    const amount = review?.amount ?? (unit === 'USD' ? max ?? min ?? 0 : 0);
    const amountLabel = review?.amountLabel ?? (min && max && min !== max && unit === 'USD'
      ? currency.format(min) + ' to ' + currency.format(max) : amount ? currency.format(amount) : '');
    records.set(id, {
      id, name: review?.name ?? item.name, deadline, amount, amountLabel, levels, country: 'United States',
      countries: review?.countries ?? ['United States'],
      region, field: fields.length === 1 ? fields[0] : '', fields, gpa: review?.gpa ?? item.eligibility?.gpa_min ?? 0,
      tags: [...new Set([...levels, ...fields, ...(region ? [region] : [])])],
      description: conditions[0] ?? 'View the sponsor’s application requirements and deadline.',
      sourceName: item.provenance.source_name ?? item.sponsor ?? 'Scholarship sponsor', sourceUrl,
      sourceVerifiedAt: review ? '2026-11-22' : item.provenance.last_verified,
      attribution: 'Open Scholarships', residency, conditions,
      status: review ? 'Application dates checked against sponsor' : 'Open in the source catalog', documents: review?.documents ?? [],
      application: review?.application, manualReason: review?.manualReason ?? 'Confirm the application window and complete the sponsor’s application.',
    });
  }
  return [...records.values()];
}

export function parseJumpStart(html) {
  // The sponsor's static pages contain a title, a summary, a dated deadline, and an application link per award.
  return [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3\b|$)/g)].map(([, titleHtml, section]) => {
    const title = plain(titleHtml);
    if (!title.startsWith('College JumpStart ')) return null;
    const path = section.match(/<a\s+href="([^"]+)"[^>]*>\s*Apply here\s*<\/a>/i)?.[1];
    const target = path && sameOrigin(path, jumpStart, /^\/application-[a-z-]+$/);
    if (!target) return null;
    const description = plain(section.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1]);
    const deadline = plain(section.match(/<strong>Deadline<\/strong>([\s\S]*?)<\/p>/i)?.[1]);
    return record({
      key: 'js-' + target.pathname.replace('/application-', ''),
      title, deadline, description, amountLabel: description.match(/\$[\d,]+/)?.[0] ?? '',
      education: 'High school, college student, adult learner', countries: ['United States'], source: 'College JumpStart Scholarship',
      target, status: 'Deadline published by sponsor',
    });
  }).filter(Boolean);
}

export function parseOVCLeads(html) {
  const section = html.match(/<ul\b[^>]*\bid=["']slp-ul["'][^>]*>([\s\S]*?)<\/ul>/i)?.[1];
  if (!section) throw new Error('The OVC directory list was unavailable.');
  const leads = new Map();
  for (const [, attributes, body] of section.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/gi)) {
    const sponsor = plain(attributes.match(/\bdata-firm=["']([^"']*)["']/i)?.[1]);
    const deadline = dateOf(attributes.match(/\bdata-deadline=["']([^"']*)["']/i)?.[1] ?? '');
    const amount = Number(attributes.match(/\bdata-amount=["'](\d+)["']/i)?.[1]);
    const anchor = body.match(/<h4\b[^>]*>[\s\S]*?<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    const sponsorUrl = httpsLink(plain(anchor?.[1]));
    const name = plain(anchor?.[2]);
    if (!sponsor || !name || !deadline || !sponsorUrl || !Number.isSafeInteger(amount) || amount < 1) continue;
    leads.set(sponsorUrl + ' ' + deadline, { name, sponsor, deadline, amount, sponsorUrl });
  }
  if (!leads.size) throw new Error('The OVC directory had no usable sponsor links.');
  return [...leads.values()].sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));
}

const ovcSponsorPages = new Map([
  ['https://www.missduiarizona.com/military-veteran-scholarship', { id: 'ovc-behan-military-veteran' }],
  ['https://www.schwartzinjurylaw.com/scholarship', { id: 'ovc-schwartz-perseverance' }],
  ['https://www.skuroslaw.com/family-law-scholarship', { id: 'ovc-justice-in-family-law', levels: ['Undergraduate', 'Graduate'],
    description: 'For current or aspiring law students interested in family law practice and policy.' }],
  ['https://www.alexdentalart.com/scholarship', { id: 'ovc-saving-smiles', levels: ['Undergraduate', 'Graduate', 'Trade or vocational'],
    description: 'For students pursuing dentistry in a dental, undergraduate, associate, or certificate program.' }],
  ['https://www.henleylaw.net/scholarship', { id: 'ovc-dedicated-volunteer', levels: ['Undergraduate', 'Graduate'],
    description: 'For students who have served their communities through volunteer work.' }],
  ['https://www.thedoanlawfirmflorida.com/scholarship', { id: 'ovc-lifeguard-heroes', levels: ['Undergraduate', 'Graduate'],
    description: 'For current or former lifeguards pursuing an undergraduate or graduate degree.',
    distribution: /award (five|5) students with scholarships in the amount of \$([\d,]+)/i }],
  ['https://www.jjblawoffice.com/healthcare-professional-scholarship', { id: 'ovc-healthcare-professional', levels: ['Undergraduate', 'Graduate', 'Trade or vocational'],
    description: 'For students in accredited U.S. programs leading toward a healthcare career.' }],
  ['https://www.mytexasfirm.com/scholarship', { id: 'ovc-underdog', levels: ['Undergraduate'],
    description: 'Burress Injury Law supports undergraduate students with records of perseverance and service.' }],
  ['https://www.thegoldlawfirm.net/scholarship', { id: 'ovc-challenge-yourself', levels: ['High school', 'Undergraduate'],
    description: 'For first-time college freshmen with experience in specified skill-building activities.',
    distribution: /provide (five|5) scholarship awards[^.]*\.\s*Each award is worth \$([\d,]+)/i }],
  ['https://www.hoggattlaw.com/children-of-injured-workers-scholarship', { id: 'ovc-children-of-injured-workers',
    description: 'For students whose parent was injured or killed in a work-related accident.' }],
  ['https://www.tkklaw.com/scholarship', { id: 'ovc-path-to-law', levels: ['Undergraduate'],
    description: 'For undergraduates interested in a law career. The sponsor specifies GPA, citizenship, and household income requirements.' }],
  ['https://www.fightsforright.com/scholarship', { id: 'ovc-committing-to-justice', levels: ['Graduate'],
    description: 'For law students pursuing a career in the legal profession.' }],
  ['https://www.zidelawgroup.com/scholarship', { id: 'ovc-renewed-horizons',
    description: 'For single parents pursuing a college degree.' }],
  ['https://www.immigrationabogado.com/scholarship', { id: 'ovc-dreams-without-borders', levels: ['Graduate'],
    description: 'For law students from immigrant families.' }],
  ['https://www.diquattrolawoffices.com/scholarship', { id: 'ovc-lawyers-of-tomorrow', levels: ['Graduate'],
    description: 'For a law student preparing for a legal career.' }],
  ['https://www.newlandlaw.com/newland-and-newland-about-our-firm/scholarship', { id: 'ovc-single-parent',
    description: 'For students who are single parents or children of a single parent.' }],
  ['https://www.ackerwarren.com/scholarship', { id: 'ovc-youth-mentor', levels: ['Undergraduate'],
    description: 'For college freshmen enrolled at an accredited college or university.',
    distribution: /provides (two|2) awards, each worth \$([\d,]+)/i }],
  ['https://www.hillfamilylaw.com/scholarship', { id: 'ovc-open-courts', levels: ['High school', 'Undergraduate', 'Graduate'],
    description: 'Two student awards, one for high school seniors and undergraduates and one for graduate students. Choose the appropriate form on the sponsor page.',
    distribution: /offers (two|2) \$([\d,]+) awards/i }],
  ['https://www.kanoski.com/community-involvement/distracted-driving-scholarship', { id: 'ovc-stand-up-distracted-driving',
    levels: ['High school', 'Undergraduate', 'Graduate'],
    description: 'For U.S. students addressing the consequences of distracted driving. Review the sponsor’s enrollment criteria.',
    distribution: /offering (five|5) scholarships, in the amount of \$([\d,]+) each/i }],
]);

function currentOVCApplication(lead, html) {
  const source = html.replace(/<!--[^]*?-->|<(script|style|nav|footer)\b[^>]*>[^]*?<\/\1>/gi, '');
  const headings = [...source.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)];
  const words = value => plain(value).normalize('NFKC').toLowerCase();
  const title = headings.find(heading => words(heading[1]).includes(words(lead.name)) && !/winners/i.test(heading[1]));
  const destination = /<(?:a|iframe)\b[^>]*\s(?:href|src)=["']https:\/\/scholarshipapp\.ovcscholarshipnetwork\.com\/apply\/\d+(?=[?"'])/i;
  if (!title || !destination.test(source)) return {};

  const pastWinners = headings.find(heading => heading.index > title.index && /^(?:winners\b|past winners\b)|scholarship winners\b/i.test(words(heading[1])));
  const current = plain(source.slice(title.index, pastWinners?.index)).normalize('NFKC');
  return { current, text: plain(source.slice(0, pastWinners?.index)).normalize('NFKC') };
}

export function checkOVCSponsor(lead, html, distribution) {
  const { current, text } = currentOVCApplication(lead, html);
  if (!current) return { state: 'source-unconfirmed' };
  if (/applications? (?:are )?(?:currently )?(?:closed|no longer accepted)/i.test(current)) return { state: 'sponsor-closed' };
  const dates = new Set();
  const month = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
  const candidates = current.matchAll(new RegExp(`\\b(?:${month} \\d{1,2}, \\d{4}|(\\d{1,2})/(\\d{1,2})/(\\d{4}))\\b`, 'gi'));
  for (const date of candidates) {
    const preceding = current.slice(Math.max(0, date.index - 140), date.index).replace(/\b([ap])\.\s*m\./gi, '$1m');
    if (/\b(?:notif(?:y|ied|ication)|announc(?:e|ed|ement)|interviews?)\b[^.!?]{0,60}$/i.test(preceding)) continue;
    const deadlineLabel = /\b(?:deadline|(?:final )?due date|are due|(?:application|submission) (?:period )?(?:closes|will close))\b[^.!?]{0,70}$/i;
    const submissionInstruction = /\b(?:submit(?:ted)?|apply|accept(?:ed|ing)?)\b[^.!?:]{0,100}\b(?:by|before|prior to|no later than|until|through)\b[^.!?:]{0,24}$/i;
    if (!deadlineLabel.test(preceding) && !submissionInstruction.test(preceding)) continue;
    const published = date[1] ? `${date[3]}-${date[1].padStart(2, '0')}-${date[2].padStart(2, '0')}` : dateOf(date[0]);
    if (isoDate(published)) dates.add(published);
  }
  if (dates.size !== 1) return { state: 'deadline-unconfirmed' };
  const [deadline] = dates;
  if (deadline !== lead.deadline) return { state: 'deadline-differs', deadline };

  if (distribution) {
    const breakdown = text.match(distribution);
    const recipients = { two: 2, five: 5 }[breakdown?.[1]?.toLowerCase()] ?? Number(breakdown?.[1]);
    const amount = Number(breakdown?.[2].replaceAll(',', ''));
    if (recipients * amount === lead.amount) return { state: 'confirmed', amount, recipients };
    return { state: 'amount-unconfirmed' };
  }
  const amounts = [...current.matchAll(/\$([\d,]+)/g)];
  const matched = amounts.some(value => Number(value[1].replaceAll(',', '')) === lead.amount
    && /\b(?:scholarships?|awards?|awarded|prize|recipient|winner|receive)\b/i.test(current.slice(Math.max(0, value.index - 65), value.index + value[0].length + 42)));
  return matched ? { state: 'confirmed', amount: lead.amount } : { state: 'amount-unconfirmed' };
}

export function readOVCStudentEligibility(lead, html) {
  const { current } = currentOVCApplication(lead, html);
  if (!current) return null;
  const genericSchool = /\b(?:an |a )?(?:accredited )?(?:(?:four|two)[- ]year )?(?:college, university, or (?:law|trade) school|college (?:or|and) (?:university|trade school)|university(?: or law school)?|(?:trade|law) school|law program|post[- ]secondary institution|accredited school|(?:undergraduate|graduate)(?:[ /,]+(?:and |or )?(?:law|undergraduate|graduate|trade school)){0,3} (?:degree |academic )?program)\b/gi;
  const schools = [...current.matchAll(genericSchool)];
  const enrollment = schools.find(match => {
    const before = current.slice(Math.max(0, match.index - 95), match.index);
    const after = current.slice(match.index + match[0].length, match.index + match[0].length + 94);
    return /\b(?:enroll(?:ed|ing)?|attend(?:ing)?|accept(?:ed|ance)|pursu(?:e|ing)|admitted|student|freshman)\b[^.!?:]{0,62}$/i.test(before)
      && /^\s*(?:within|in|across|throughout) (?:the )?(?:United States\b|U\.S\.(?!\w))/i.test(after)
      && !/\b(?:one of the following|nominated by|must attend one of|only at|partner (?:colleges?|universit(?:y|ies)|schools?)|at the University of)\b/i.test(current);
  });
  if (!enrollment) return null;
  const school = enrollment[0];
  const before = current.slice(Math.max(0, enrollment.index - 70), enrollment.index);
  const levels = [];
  if (/undergraduate/i.test(school) || /undergraduate (?:student|degree)|college freshman/i.test(before)) levels.push('Undergraduate');
  if (/\bgraduate\b|law (?:school|program)/i.test(school) || /\b(?:graduate|law) student/i.test(before)) levels.push('Graduate');
  if (/trade school/i.test(school)) levels.push('Trade or vocational');
  return { levels, description: 'Students at eligible U.S. schools can apply directly. Review the sponsor’s full eligibility rules and required materials.' };
}

async function inspectOVCSponsors(directory, currentDate, readText, previous) {
  if (!directory || directory.stale) return { directory, awards: previous.map(reuseListing) };
  const checked = new Map();
  const verifiedSchools = new Map();
  const reviews = new Map(reviewedSponsorAwards.filter(award => award.id.startsWith('ovc-')).map(award => [award.id, award]));
  const pending = directory.entries.filter(lead => lead.deadline >= currentDate);
  for (let start = 0; start < pending.length; start += 8) {
    await Promise.all(pending.slice(start, start + 8).map(async lead => {
      const { hostname, port } = new URL(lead.sponsorUrl);
      if (port || !ovcSponsorHosts.has(hostname)) {
        checked.set(lead, { state: 'source-unreviewed' });
        return;
      }
      const reviewed = ovcSponsorPages.get(lead.sponsorUrl);
      const verification = await readText(lead.sponsorUrl).then(html => {
        const result = checkOVCSponsor(lead, html, reviewed?.distribution);
        if (result.state !== 'confirmed' || reviewed) return result;
        const [levels, description] = ovcReviewedEligibility.get(lead.sponsorUrl) ?? [];
        const eligibility = levels ? { levels, description } : readOVCStudentEligibility(lead, html);
        if (!eligibility) return { state: 'eligibility-unconfirmed' };
        verifiedSchools.set(lead, eligibility);
        return result;
      })
        .catch(() => ({ state: 'source-unavailable' }));
      checked.set(lead, verification);
    }));
  }
  const awards = pending.flatMap(lead => {
    const verification = checked.get(lead);
    if (verification.state === 'source-unavailable') {
      const cached = previous.find(award => award.sourceUrl === lead.sponsorUrl && award.deadline === lead.deadline);
      return cached ? [reuseListing(cached)] : [];
    }
    if (verification.state !== 'confirmed') return [];
    const source = ovcSponsorPages.get(lead.sponsorUrl) ?? {
      ...verifiedSchools.get(lead),
      id: 'ovc-' + createHash('sha256').update(lead.sponsorUrl).digest('hex').slice(0, 16),
    };
    const reviewed = reviews.get(source.id);
    const sameCycle = reviewed?.deadline === lead.deadline && reviewed.amount === verification.amount;
    const { amount, recipients } = verification;
    return [{
      ...(sameCycle ? reviewed : {}), id: source.id, name: sameCycle ? reviewed.name : lead.name,
      deadline: lead.deadline, amount,
      amountLabel: currency.format(amount) + (recipients ? ` each (${recipients} awards)` : ''),
      country: 'United States', countries: ['United States'], levels: sameCycle ? reviewed.levels : source.levels ?? [],
      description: sameCycle ? reviewed.description : source.description || 'Review the law firm’s scholarship page for eligibility and required materials.',
      sourceName: lead.sponsor, sourceUrl: lead.sponsorUrl, sourceVerifiedAt: currentDate,
      status: 'Award and deadline checked against sponsor', requiresEligibilityReview: true,
      tags: sameCycle ? reviewed.tags : ['United States'], documents: sameCycle ? reviewed.documents : [],
      application: { method: 'OVC Scholarship Network', button: 'Open sponsor application' },
      manualReason: 'Confirm eligibility and complete the application from the sponsor’s scholarship page.',
    }];
  });
  return { directory: { ...directory, entries: directory.entries.map(lead => checked.has(lead)
    ? { ...lead, sponsorVerification: checked.get(lead) } : lead) }, awards };
}

async function getText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(14000), redirect: 'error' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.text();
}

async function directorySnapshot(previous, url, name, parse, readText) {
  try {
    const entries = parse(await readText(url));
    return { url: url.href, name, checkedAt: new Date().toISOString(), entries };
  } catch (error) {
    console.warn(name + ' could not refresh. ' + error.message);
    return previous && { ...previous, stale: true };
  }
}

function reuseListing(award) {
  const { formReview, ...publicListing } = award;
  return { ...publicListing, discoveryStale: true, status: 'Using previous sponsor information' };
}

async function collect(output, { readText, inspectBrook, now }) {
  const current = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'America/New_York' }).format(now);
  const previous = await readFile(output, 'utf8').then(JSON.parse).catch(() => ({}));
  const oldRecords = previous.records ?? [];
  const issues = [];
  const cached = (name, matches) => {
    issues.push(name);
    return oldRecords.filter(matches).map(reuseListing);
  };
  const sources = [
    ['Open Scholarships', 'open-', readText(openScholarships).then(value => parseOpenScholarships(JSON.parse(value), current))],
    ['College JumpStart Scholarship', 'js-', readText(jumpStart).then(parseJumpStart).then(list => {
      if (!list.length) throw new Error('No dated sponsor listings found.');
      return list;
    })],
  ];
  const [feedAwards, ovc, brook, delegatedAwards, canadian, dar, uca, calgary, campus] = await Promise.all([
    Promise.all(sources.map(([name, prefix, task]) => task.catch(error => {
      console.warn(name + ' could not refresh. ' + error.message);
      return cached(name, award => award.id.startsWith(prefix));
    }))),
    directorySnapshot(previous.ovc, ovcDirectory, 'OVC Scholarship Network', parseOVCLeads, readText)
      .then(directory => {
        if (!directory || directory.stale) issues.push('OVC Scholarship Network');
        return inspectOVCSponsors(directory, current, readText, oldRecords.filter(award => award.id.startsWith('ovc-')));
      }),
    inspectBrook().catch(error => {
      console.warn('Brook application form could not be checked. ' + error.message);
      issues.push('Brook Church-Koegel Scholarship');
      return { status: 'Check the sponsor for current application requirements' };
    }),
    inspectDelegatedAwards(readText, current, previous.delegatedAwards, program => issues.push(`Delegate rules for ${program}`)),
    inspectCanadianAwards(readText, current, (name, id) => cached(name, award => award.id === id)),
    inspectDarAwards(readText, current, () => cached('DAR AcademicWorks', award => award.id.startsWith('dar-'))),
    inspectUcaNursingAwards(readText, current, id => cached(id ? 'UCA nursing award ' + id.slice(4) : 'UCA nursing scholarships',
      award => id ? award.id === id : award.id.startsWith('uca-'))),
    inspectUCalgaryAwards(readText, current, id => cached(id ? 'UCalgary award ' + id : 'UCalgary entrance scholarships',
      award => id ? award.id === id : award.id.startsWith('ca-ucalgary-'))),
    inspectCampusAwards(readText, current, (school, id) => cached(id ?? school + ' campus scholarships',
      award => id ? award.id === id : award.id.startsWith(school + '-')), now),
  ]);
  const verifiedAt = now.toISOString();
  const reviewed = reviewedSponsorAwards.filter(item => !item.id.startsWith('ovc-'))
    .map(item => item.id === brookId ? { ...item, ...brook } : item);
  const records = [...feedAwards.flat(), ...reviewed, ...ovc.awards, ...canadian, ...dar, ...uca, ...calgary, ...campus, ...crossSchoolAwards].filter(item =>
    item.deadlineAt ? Date.parse(item.deadlineAt) > now.getTime() : item.deadline >= current);
  const grantPower = await inspectGrantPower(readText, records.filter(item => !item.discoveryStale));
  const oldIds = new Set(oldRecords.map(item => item.id));
  const ids = new Set(records.map(item => item.id));
  const toWrite = {
    verifiedAt,
    collection: { issues: issues.sort(), added: records.filter(item => !oldIds.has(item.id)).length,
      removed: oldRecords.filter(item => !ids.has(item.id)).length },
    ovc: ovc.directory,
    delegatedAwards,
    records: records.map(item => {
      const formReview = grantPower.get(item.sourceUrl);
      if (!formReview) return item.discoveryStale ? item : { ...item, checkedAt: verifiedAt };
      return { ...item, amount: formReview.awardAmount, amountLabel: currency.format(formReview.awardAmount), formReview,
        application: { method: 'GrantPower', submitter: 'Applicant' },
        checkedAt: verifiedAt, manualReason: 'This provider requires your personal certification. Review and submit on the provider form.' };
    }),
  };
  const target = fileURLToPath(output);
  const temporary = target + '.' + process.pid + '.tmp';
  await writeFile(temporary, JSON.stringify(toWrite, null, 2) + '\n');
  await rename(temporary, target);
  return toWrite;
}

export async function refresh(output = new URL('./.data/discovered.json', import.meta.url), {
  readText = getText, inspectBrook = inspectBrookApplication, now = new Date(),
} = {}) {
  const target = fileURLToPath(output);
  await mkdir(dirname(target), { recursive: true, mode: 0o700 });
  const lock = new DatabaseSync(target + '.lock.sqlite');
  try {
    lock.exec('BEGIN IMMEDIATE');
    return await collect(output, { readText, inspectBrook, now });
  } finally {
    lock.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const destination = process.env.AWARD_CATALOG_FILE;
    const report = await refresh(destination ? pathToFileURL(resolve(destination)) : undefined);
    console.log('Discovered ' + report.records.length + ' current provider listings at ' + report.verifiedAt);
    console.log(`${report.collection.added} added, ${report.collection.removed} removed`);
    if (report.collection.issues.length) console.log('Sources needing another check: ' + report.collection.issues.join(', '));
    if (report.ovc) console.log('OVC directory leads: ' + report.ovc.entries.length + (report.ovc.stale ? ' (previous refresh)' : ''));
    console.log('OVC sponsor-confirmed awards: ' + report.records.filter(item => item.id.startsWith('ovc-')).length);
    console.log('Proxy and coordinator awards: ' + report.delegatedAwards.length);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
