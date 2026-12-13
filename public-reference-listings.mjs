import { scholarshipSearch, searchText } from './public/catalog.mjs';
import { reportedEssayNote } from './public/application-prep.mjs';
import { scholarshipSponsorName } from './public/scholarship-decisions.mjs';
import { provinces, states } from './public/reference-onboarding-data.mjs';
import { awardDetailContent, awardDetailDocument } from './public-scholarship-layout.mjs';
import listings from './public-reference-listings.json' with { type: 'json' };
import referenceAwardIndex from './public-reference-award-index.json' with { type: 'json' };
import reportedDetails from './public-reference-application-details.json' with { type: 'json' };
import unb from './public-unb-institutional-listings.json' with { type: 'json' };
import { campusProgramListings, campusReferenceAwards } from './campus-reference-awards.mjs';
import { referenceCategories } from './public-scholarship-categories.mjs';
import { ubcArchivedAwards, ubcCatalogPath } from './public-ubc-awards.mjs';
import { campusPortalAwards, campusPortalCatalogs, portalDeadlinePassed, portalOpensLater } from './campus-portal-awards.mjs';

const referenceOrigin = 'https://www.awardscholar.com';
const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const escapeText = value => value.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
const regions = new Map([
  ...Object.keys(states).map(name => [name, 'United States']),
  ...Object.keys(provinces).map(name => [name, 'Canada']),
]);
const applicationMethods = {
  automatic: ['Automatic consideration', 'The public listing describes automatic consideration. Check which admission or enrollment steps the sponsor requires.'],
  nomination: ['Nomination required', 'The public listing describes a nomination process. Ask the school or nominating organization how to be considered.'],
  direct: ['Direct application', 'The public listing describes a direct application. Check the sponsor’s current instructions and application window.'],
};
const sponsorApplicationNotes = new Map([
  ['fellowship-us-nih-graduate-partnerships-program', {
    timing: 'NIH individual partnerships have no fixed deadline. Institutional partnerships have separate deadlines.',
    directions: 'For an individual partnership, obtain your university’s permission and contact an NIH mentor. For an institutional partnership, complete the NIH application and follow the partner university’s instructions.',
    essayNote: 'NIH requests a personal statement for institutional partnerships. Individual applicants contact a potential NIH mentor directly.',
    materials: ['Institutional partnerships require coursework and grades, a CV, a personal statement, and contact information for three references.',
      'Individual applicants send the potential mentor a CV and contact information for three references. The partnership paperwork follows an offer.'],
    links: [['NIH institutional partnership instructions', 'https://www.training.nih.gov/research-training/pb/college_gpp/institutional/'],
      ['NIH individual partnership instructions', 'https://www.training.nih.gov/research-training/grads/gpp/individual/']],
  }],
  ['pikeville-medical-center-upike-workforce-investment-adn-scholarship', {
    links: [['University of Pikeville scholarship information', 'https://www.upike.edu/undergraduate/financial-aid/scholarships/'],
      ['Pikeville Medical Center nursing fellowship information', 'https://www.pmcky.org/jobs/registered-nurse/']],
  }],
  ['boston-university-trustee-scholarship-922676292d', {
    description: 'Boston University’s Trustee Scholarship covers undergraduate tuition and required fees. BU lists an annual 3.00 GPA and university housing as renewal conditions. Ask BU how students are considered for the current entry cycle.',
    sourceName: 'Boston University',
    directions: 'Boston University lists a nomination from a high school principal or headmaster. Check with the university for current entry instructions.',
    timing: 'Boston University lists December 1 for certain first-year merit awards. Confirm the current Trustee Scholarship deadline with the university.',
    materials: ['Complete the Boston University first-year admission application.',
      'Ask your high school principal or headmaster about the Trustee Scholarship nomination.',
      'The original listing asks applicants to choose one of two essay prompts and write up to 600 words. Confirm the current prompts and limit with Boston University.'],
    materialSource: 'Sponsor information and original listing',
    links: [['Boston University merit award descriptions', 'https://www.bu.edu/finaid/status_documents/award_base_award_description.htm'],
      ['Boston University renewal rules', 'https://www.bu.edu/finaid/how-aid-works/types-of-aid/scholarships-grants/merit-based/how-scholarships-are-renewed/'],
      ['Boston University deadlines', 'https://www.bu.edu/admissions/apply/deadlines/']],
  }],
]);
const captures = new Map([...listings.awards, ...referenceAwardIndex.fallback].map(([id, name, description, sourceName, amountLabel, deadline, eligibility, evidence]) => {
  const path = '/scholarship/' + id;
  const sponsor = sponsorApplicationNotes.get(id);
  return [id, { id, path, name, description: sponsor?.description ?? description, sourceName: sponsor?.sourceName ?? sourceName,
    amountLabel, deadline, eligibility, url: referenceOrigin + path, open: false, captured: evidence?.captured,
    reportedApplication: evidence?.application }];
}));
const capturedCampaign = captures.get('back-to-school-2026');
if (capturedCampaign) {
  capturedCampaign.deadline = '2026-12-31';
  capturedCampaign.recipientCount = 5;
  capturedCampaign.description = 'Award Scholar’s Back to School Scholarship offers five $100 Amazon gift cards. The sponsor’s listing asks students to explain what winning would mean for their education.';
}

const university = 'University of New Brunswick';
const universityCatalog = 'https://www.unb.ca/academics/calendar/undergraduate/current/awards/search/';
const universityPath = '/scholarships/canada/schools/unb';
const provincePath = '/scholarships/canada/provinces/new-brunswick';
const campusPaths = new Map([['Fredericton', universityPath + '-fredericton'], ['Saint John', universityPath + '-saint-john']]);
const universityMethods = {
  recommendation: ['University recommendation', 'UNB lists a recommendation or nomination as part of selection. Read the university’s conditions for the department and award.'],
  instructions: ['University submission instructions', 'Read this award’s instructions from UNB for the materials, selection process, and any date announced by the department.'],
  review: ['University award', 'Check UNB’s award listing for the current consideration process and any award-specific dates.'],
};
const institutional = unb.awards.map(([id, name, file, amountLabel, campus, field, levels, method, priorities, year, count]) => {
  const [methodLabel, directions] = universityMethods[method];
  const eligibility = [['Location', ['Canada', 'New Brunswick']], ['School', [university]], ['Education level', levels]];
  if (campus) eligibility.push(['Campus', [campus]]);
  if (field) eligibility.push(['Field of study', [field]]);
  if (year) eligibility.push(['Year of study', [year + ' year']]);
  if (priorities.length) eligibility.push(['Selection criteria', priorities]);
  const description = [
    campus ? `The University of New Brunswick lists this award for study at its ${campus} campus.` : 'This award appears in the University of New Brunswick’s undergraduate awards calendar.',
    field && 'The university lists the field as ' + field + '.',
    amountLabel && amountLabel !== 'Variable' && 'The published value is ' + amountLabel + '.',
    count > 0 && `The university lists ${count} ${count === 1 ? 'recipient' : 'recipients'}.`,
  ].filter(Boolean).join(' ');
  return { id, name, path: '/scholarship/' + id, url: universityCatalog + file, sourceName: university, open: false,
    amountLabel, description, eligibility, campus, verified: unb.checked, method: [methodLabel, directions] };
});
for (const award of institutional) captures.set(award.id, award);
const campusPrograms = Map.groupBy(campusProgramListings, award => award.categoryPath);
for (const award of campusProgramListings) captures.set(award.id, award);
const sponsoredListings = [...ubcArchivedAwards, ...campusPortalAwards];
for (const award of sponsoredListings) {
  const prior = captures.get(award.id);
  if (prior?.verified) continue;
  captures.set(award.id, { ...award, reportedDescription: award.communityProgram ? undefined : prior?.description });
}

export const institutionalAwardPaths = [...institutional, ...campusProgramListings, ...sponsoredListings].map(award => award.path);
export const institutionalCategoryPaths = [provincePath, universityPath, ...campusPaths.values(), ...campusPrograms.keys(),
  ubcCatalogPath, ...campusPortalCatalogs.keys()];

const categoryListings = new Map();
const listingCategories = new Map();
const sponsorReviewedCampusIds = new Set(campusReferenceAwards.map(award => award.id));
for (const [path, { awards = [], short }] of referenceCategories) {
  const entries = awards.filter(id => !sponsorReviewedCampusIds.has(id)).map(id => captures.get(id))
    .filter(award => award && (!award.verified || award.pastCycle || award.stateProgram || award.categoryPath?.endsWith('/award-catalog')));
  if (!entries.length) continue;
  categoryListings.set(path, entries);
  for (const award of entries) {
    if (!listingCategories.has(award.id)) listingCategories.set(award.id, []);
    listingCategories.get(award.id).push({ path, name: short });
  }
}

export const referenceListingCategoryPaths = new Set(categoryListings.keys());

export function referenceAwardsAt(path, openOrInstitutional) {
  const entries = categoryListings.get(path);
  if (!entries) return [];
  const displayed = new Set(openOrInstitutional.map(award => award.path));
  return entries.filter(award => !displayed.has(award.path));
}

export function institutionalAwardsAt(path) {
  if (path === universityPath || path === provincePath) return institutional;
  return campusPrograms.get(path) ?? institutional.filter(award => campusPaths.get(award.campus) === path);
}

export const publicReferenceListing = id => captures.get(id);

const indexedReferenceAwards = new Set(referenceAwardIndex.ids);
export const referenceAwardIndexPaths = referenceAwardIndex.ids.filter(id => captures.has(id)).map(id => captures.get(id).path);
export const uncapturedReferenceAwardIds = referenceAwardIndex.ids.filter(id => !captures.has(id));
export const referenceAwardIsIndexable = award => Boolean(award.verified) || indexedReferenceAwards.has(award.id);
export const referenceAwardCaptureDate = listings.captured;

function listingStatus(award, now) {
  if (portalOpensLater(award, now)) return 'Applications open ' + dateFormat.format(new Date(award.opens));
  if (portalDeadlinePassed(award, now)) return 'Published deadline passed';
  return award.rollingAdmission ? 'Rolling admission' : award.method?.[0] ?? 'Application status unconfirmed';
}

export function referenceCalendarEntry(award, now) {
  if (!award?.verified || !award.portalSignIn || !award.deadline || portalDeadlinePassed(award, now)) return undefined;
  return { id: award.id, path: award.path, name: award.name, deadline: award.deadline,
    deadlineAt: award.portalCutoff, url: award.url,
    description: 'Sponsor: ' + award.sourceName + (award.stateProgram ? '\nOSAC fund number: ' + award.number : '') };
}

function referenceApplicationUrl(award, now, calendar) {
  if (!award.verified || !award.portalSignIn || portalOpensLater(award, now)) return undefined;
  return calendar || (award.rollingAdmission && !portalDeadlinePassed(award, now)) ? award.portalSignIn : undefined;
}

function applicationInformation(award) {
  const captured = award.verified ? undefined : award.reportedApplication ?? reportedDetails.awards[award.id];
  const sponsor = sponsorApplicationNotes.get(award.id);
  const method = captured?.method && applicationMethods[captured.method];
  return {
    method: award.method?.[0] ?? method?.[0],
    essayQuestions: captured?.essay,
    essayNote: sponsor?.essayNote ?? captured?.essayNote ?? reportedEssayNote(captured?.essay),
    materials: sponsor?.materials ?? award.documents ?? captured?.materials ?? [],
    materialSource: sponsor?.materialSource ?? captured?.materialSource ?? (sponsor?.materials ? 'Sponsor instructions' :
      captured?.materials?.length ? 'Reported in the original listing' : ''),
    timing: sponsor?.timing ?? captured?.timing ?? (captured?.rolling && !award.deadline ? 'The public listing reports no fixed deadline.' : ''),
    annual: captured?.annual,
    directions: sponsor?.directions ?? award.method?.[1] ?? method?.[1] ??
      'Check the original listing and ask the sponsor about the current application window.',
    sponsorLinks: sponsor?.links ?? captured?.links ?? [],
  };
}

export function referenceListingBrief(award, detailed = false) {
  const { id, name, path, amountLabel, description, eligibility, deadline } = award;
  const sourceName = scholarshipSponsorName(award);
  const now = new Date();
  const calendar = detailed && referenceCalendarEntry(award, now);
  const applicationUrl = detailed && referenceApplicationUrl(award, now, calendar);
  const info = detailed && applicationInformation(award);
  const timing = detailed && (info.timing || award.timing || (award.portalCutoffLabel ?
    dateFormat.format(new Date(deadline)) + ' at ' + award.portalCutoffLabel : ''));
  return { id, name, path, sourceName, amountLabel, status: listingStatus(award, now),
    ...(detailed ? { description, eligibility, deadline, ...(timing ? { timing } : {}),
      ...(award.portalSignIn && deadline ? { deadlineLabel: 'Published deadline' } : {}),
      ...(calendar ? { deadlineCalendarUrl: path + '/deadline.ics' } : {}),
      ...(applicationUrl && award.applicationLabel ? { applicationUrl, applicationLabel: award.applicationLabel } : {}),
      ...(info.method ? { applicationMethod: info.method } : {}),
      ...(info.essayNote ? { essayNote: info.essayNote, essayQuestions: info.essayQuestions } : {}),
      ...(info.materials.length ? { documents: info.materials, ...(info.materialSource ? { materialSource: info.materialSource } : {}) } : {}),
      directions: info.directions,
      ...(info.sponsorLinks.length ? { sponsorLinks: info.sponsorLinks } : {}),
      ...(award.verified ? { officialUrl: award.url } : {}) } : {}) };
}

const fixedAmount = value => Number(/^(?:US|CA?)?\$([\d,]+)(?:\.00)?$/.exec(value)?.[1]?.replaceAll(',', '')) || 0;

export function searchReferenceListings(query, { level, country, countries = country ? [country] : [],
  education = level ? [level] : [], field = [], minimum = 0, sort, publishedPaths, hasArchivedAward, limit = 12 }) {
  const matches = scholarshipSearch(query);
  const titleQuery = searchText(query);
  const rank = award => Number(searchText(award.name).includes(titleQuery));
  return [...captures.values()].filter(award => !publishedPaths.has(award.path) &&
    (!minimum || fixedAmount(award.amountLabel) >= minimum) &&
    (!education.length || award.eligibility.some(([label, values]) => label === 'Education level' && values.some(value => education.includes(value)))) &&
    (!field.length || award.eligibility.some(([label, values]) => ['Major', 'Field of study'].includes(label) &&
      values.some(value => field.includes(value)))) &&
    (!countries.length || award.eligibility.some(([label, values]) => label === 'Location' &&
      values.some(value => countries.includes(regions.get(value) ?? value)))) &&
    matches({ name: award.name, description: award.description, tags: [award.sourceName, ...award.eligibility.flatMap(([, values]) => values)] }) &&
    !hasArchivedAward?.(award.id))
    .sort((a, b) => rank(b) - rank(a) || (
      sort === 'high' ? fixedAmount(b.amountLabel) - fixedAmount(a.amountLabel) :
        sort === 'low' ? (fixedAmount(a.amountLabel) || Infinity) - (fixedAmount(b.amountLabel) || Infinity) : 0
    ) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).slice(0, limit);
}

export function referenceListingDocument(origin, trail, award, now = new Date()) {
  const confirmed = Boolean(award.verified);
  const usePortal = Boolean(referenceCalendarEntry(award, now));
  const applicationUrl = referenceApplicationUrl(award, now, usePortal);
  const deadline = award.deadline && dateFormat.format(new Date(award.deadline));
  const opensLater = portalOpensLater(award, now);
  const status = usePortal && !opensLater ? 'Due ' + deadline : listingStatus(award, now);
  const info = applicationInformation(award);
  const directions = info.directions;
  const officialTime = award.portalCutoffLabel ? ' at ' + award.portalCutoffLabel : '';
  const deadlinePublisher = award.stateProgram || award.communityProgram ? award.sourceName : 'The university';
  const deadlineAnswer = award.portalSignIn ? `${deadlinePublisher} lists ${deadline}${officialTime}. Check the award page for any updates and supplemental materials.` :
    `The public listing shows ${deadline}${info.annual ? ' for the reported annual cycle' : ''}. Confirm the current deadline and time zone with the sponsor.`;
  const reportedEligibility = [...new Set(award.eligibility.flatMap(([, values]) => values))].slice(0, 5);
  const subject = `the ${award.name}`;
  const deadlineQuestion = confirmed ? 'When is the deadline?' : `When is ${subject} deadline?`;
  const questions = [
    ...(award.amountLabel && award.amountLabel !== 'Check current amount' ? [[award.pastCycle ? 'What amount did UBC publish?' :
      confirmed ? 'How much is the award?' : `How much is ${subject}?`,
      award.pastCycle ? `The ${award.pastCycle} catalog lists ${award.amountLabel}. Check with UBC for a current amount.` :
        confirmed ? `${award.sourceName} lists the award value as ${award.amountLabel}.` :
          `The public listing reports ${award.amountLabel}. Confirm the current amount with the sponsor.`]] : []),
    ...(award.opens ? [['When do applications open?', 'The foundation lists ' + dateFormat.format(new Date(award.opens)) + ' as the first day to apply.']] : []),
    ...(info.timing ? [[deadlineQuestion, info.timing]] :
      deadline ? [[confirmed && award.portalSignIn && !award.stateProgram && !award.communityProgram ?
        'What deadline does the university list?' : deadlineQuestion, deadlineAnswer]] : []),
    ...(award.timing ? [['When is the deadline?', award.timing]] : []),
    ...(!confirmed && reportedEligibility.length ? [[`Who is eligible for ${subject}?`, 'The public listing includes ' +
      reportedEligibility.join(', ') + ' among its criteria. Confirm the full requirements with the sponsor.']] : []),
    ...(info.essayNote ? [[confirmed ? 'Does this scholarship require an essay?' : `Does ${subject} require an essay?`, info.essayNote]] : []),
    ...(!confirmed && info.method ? [[`How do I apply for ${subject}?`, directions]] : []),
    ...(!confirmed ? [['Is this scholarship accepting applications?', 'The current application window is unconfirmed. Check with the sponsor before preparing an application.']] : []),
    ...(confirmed ? [['How are students considered?', directions]] : []),
  ];
  const citationDate = award.verified ?? award.captured ?? listings.captured;
  const checked = `<time datetime="${citationDate}">${dateFormat.format(new Date(citationDate))}</time>`;
  const exactAmount = confirmed && !award.pastCycle && /^C\$([\d,]+)(?:\.00)?$/.exec(award.amountLabel)?.[1];
  const categories = listingCategories.get(award.id) ?? [];
  const schoolCategory = categories.find(category => category.path.includes('/schools/'));
  const groups = confirmed ? [{ path: award.categoryPath ?? campusPaths.get(award.campus) ?? universityPath,
    name: award.categoryName ?? `${award.categoryPath ? award.sourceName : award.campus || 'UNB'} scholarships` }] :
    [schoolCategory, ...categories.filter(category => category !== schoolCategory)].filter(Boolean).slice(0, 6);
  const related = (categoryListings.get(groups[0]?.path) ?? []).filter(entry => entry.id !== award.id).slice(0, 3);
  const { content, navigationHtml, onboardingHref } = awardDetailContent(award, {
    reference: { eligibility: award.eligibility, confirmed, applicationGuide: award.applicationGuide, pastCycle: award.pastCycle,
      portalSignIn: applicationUrl, hasCalendar: usePortal, applicationLabel: award.applicationLabel,
      stateProgram: award.stateProgram, communityProgram: award.communityProgram, reportedDescription: award.reportedDescription,
      applicationMethod: info.method, sponsorLinks: info.sponsorLinks, essayNote: info.essayNote, essayQuestions: info.essayQuestions,
      materialSource: info.materialSource },
    archiveStatus: status,
    checked, directions, deadlineTitle: confirmed || info.timing ? 'Timing' : 'Reported deadline',
    deadlineLabel: info.timing ? escapeText(info.timing) : deadline ? `<time datetime="${award.portalCutoff ?? award.deadline}">${deadline}${officialTime}</time>` : (award.timing && escapeText(award.timing)) || (confirmed
      ? 'Check the university’s current instructions for key dates.' : 'Ask the sponsor about the next deadline.'),
    conditions: [], preferences: [], fields: info.materials, programs: [], related, groups, questions,
  });
  const description = confirmed ? award.description : 'Public scholarship listing. Current application status is unconfirmed. ' + award.description;
  const verifiedTerms = confirmed && !award.pastCycle;
  const grant = verifiedTerms ? { description,
    ...(!award.stateProgram && !award.communityProgram ? { sameAs: award.url } : {}),
    ...(award.sourceName ? { funder: { '@type': 'Organization', name: award.sourceName } } : {}),
    ...(award.sourceAmount ? { amount: { '@type': 'MonetaryAmount', currency: award.sourceCurrency ?? 'USD', value: award.sourceAmount } } :
      exactAmount ? { amount: { '@type': 'MonetaryAmount', currency: 'CAD', value: Number(exactAmount.replaceAll(',', '')) } } :
        award.sourceMinimumAmount ? { amount: {
          '@type': 'MonetaryAmount', currency: award.sourceCurrency ?? 'USD', minValue: award.sourceMinimumAmount,
        } } : {}),
  } : undefined;
  return awardDetailDocument(origin, [...trail, [award.name, award.path]], award, description, content, {
    grant, checked: citationDate, showTerms: verifiedTerms, questions, navigationHtml, onboardingHref,
  });
}
