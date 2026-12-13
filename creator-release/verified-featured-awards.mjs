import { crossSchoolAwards } from './reviewed-awards.mjs';
import { sponsorCycles } from './facebook-collector/publication-sponsor-cycles.mjs';

const reviewed = id => crossSchoolAwards.find(award => award.id === id);
const eliteId = 'elite-lawyer-against-all-odds-spring-2027';
const elite = sponsorCycles.get(eliteId);
const dream = reviewed('scholarship-america-dream-2027');
const noaa = reviewed('noaa-hollings-2027');
const liveMas = reviewed('live-mas-2027');
const techForm = 'https://www.grantpower.com/digital_app_materialize.cfm?id=unplug';

export const featuredAwards = [{
  id: eliteId, name: 'Elite Lawyer Against All Odds Scholarship',
  amount: elite.amount, deadline: elite.deadline, gpa: elite.gpa,
  levels: ['Undergraduate', 'Trade or vocational'],
  sourceName: elite.sourceName, sourceUrl: elite.source, url: elite.applicationUrl,
  description: elite.description,
  conditions: [...elite.conditions, elite.instructions], documents: elite.documents,
  keyRequirements: ['Submit a 3 to 5 minute video'],
}, {
  id: 'kitchen-cabinet-kings-entrepreneur-2026', name: 'Kitchen Cabinet Kings Entrepreneur Scholarship',
  amount: 2500, deadline: '2026-12-31', sourceName: 'Kitchen Cabinet Kings',
  sourceUrl: 'https://kitchencabinetkings.com/scholarship',
  levels: ['Undergraduate', 'Trade or vocational'],
  description: 'For U.S. students enrolled or planning to enroll in an eligible college, university, or trade school.',
  conditions: ['Follow Kitchen Cabinet Kings on at least two social platforms.',
    'Write your own essay of up to 500 words. The sponsor prohibits AI writing tools.'],
  documents: ['Essay in PDF or .doc format', 'Social media usernames'],
  essayRequirements: 'Explain how you would start a small business with $10,000 and access to AI tools.',
  essayMaxWords: 500, essayPolicy: 'independent',
  keyRequirements: ['Write your own essay', 'Follow on two social platforms'],
}, {
  ...noaa,
  amountLabel: 'Up to $9,500 per year for two years',
  awardBenefit: 'Plus a paid 10-week internship',
  description: 'Two years of academic assistance and a paid summer internship at NOAA or a partner facility.',
  sourceUrl: 'https://www.noaa.gov/office-education/hollings-scholarship/prospective/faq',
  documents: ['Application and essays', 'Two academic references', 'Transcripts', 'Anticipated graduation date letter'],
  keyRequirements: ['NOAA-related field of study', '3.0 GPA or higher'],
}, {
  ...dream,
  amountLabel: 'Up to $10,000', amountMax: 10000,
  awardBenefit: 'Renewable for up to three additional years',
  description: 'Renewable funding for current undergraduates pursuing their first associate or bachelor’s degree.',
  documents: ['Personal statement on your goals and challenges you have overcome', 'Academic transcript',
    'Proof of citizenship, permanent residence or DACA status', 'Tax forms or alternative income documentation',
    'One online recommendation'],
  essayRequirements: 'Prepare a personal statement on your education and career goals and challenges you have overcome.',
  keyRequirements: ['Financial need', '3.0 GPA or higher'], essayPolicy: 'manual',
}, {
  id: 'digital-responsibility-technology-addiction-2027', name: 'Technology Addiction Awareness Scholarship',
  amount: 1000, deadline: '2027-01-30', sourceName: 'Digital Responsibility',
  sourceUrl: 'https://www.digitalresponsibility.org/technology-addiction-awareness-scholarship', url: techForm,
  verificationUrls: ['https://www.digitalresponsibility.org/scholarships', techForm],
  levels: ['High school', 'Undergraduate', 'Graduate'],
  description: 'A scholarship from Digital Responsibility about how we use technology.',
  conditions: ['U.S. citizens or legal residents in high school, homeschool, or entering or attending college or graduate school. No age limit.',
    'Certify that the response is original and your own work.'],
  documents: ['140-character personal statement'],
  essayRequirements: 'Complete the sponsor’s sentence about what you would rather do than spend time with technology.',
  essayMaxCharacters: 140, essayPolicy: 'independent', keyRequirements: ['Start with your own 140-character response'],
}, {
  id: 'burress-underdog-spring-2027', name: 'Burress Injury Law Underdog Scholarship',
  amount: 2500, amountMin: 2500, amountMax: 5000, amountLabel: '$2,500 to $5,000',
  deadline: '2026-12-09', sourceName: 'Burress Injury Law', sourceUrl: 'https://www.mytexasfirm.com/scholarship',
  levels: ['Undergraduate'],
  description: 'For U.S. citizens enrolled in an undergraduate program at an accredited U.S. school for Spring 2027.',
  conditions: ['Show a record of volunteer or community service and take at least 12 credit hours when awards are issued.',
    'Write up to 500 words about a challenge you persevered through and how it shaped your future.'],
  documents: ['Essay', 'Professional photo', 'Proof of enrollment'],
  keyRequirements: ['Essay, professional photo and proof of enrollment'],
}, {
  ...liveMas,
  name: 'Taco Bell Live Más Scholarship', amount: 5000, amountMin: 5000, amountMax: 25000,
  amountLabel: '$5,000, $10,000 or $25,000',
  sourceUrl: 'https://tacobellfoundation.org/live-mas-scholarship/eligibilityfaq/',
  verificationUrls: ['https://www.tacobell.com/newsroom/taco-bell-foundation-opens-live-mas-scholarship-applications'],
  description: 'Tell the Taco Bell Foundation about your passion, community and impact.',
  conditions: ['New applicants must be 16 to 26 and meet the sponsor’s U.S. residency or military-dependent rules.',
    'Be on track to apply to or currently enrolled in an accredited postsecondary program.'],
  documents: ['Original video of 30 seconds to 2 minutes or original essay of 250 to 500 words'],
  keyRequirements: ['Submit an original video or essay'],
}, {
  id: 'gen-kelly-tanabe-fall-2026', name: 'Gen and Kelly Tanabe Scholarship',
  amount: 1000, deadline: '2026-12-31', sourceName: 'Gen and Kelly Tanabe Scholarship',
  sourceUrl: 'https://www.genkellyscholarship.com/scholarship-details',
  url: 'https://www.genkellyscholarship.com/apply',
  verificationUrls: ['https://www.genkellyscholarship.com/application-status'],
  levels: ['High school', 'Undergraduate', 'Graduate'],
  description: 'A merit-based scholarship based primarily on the applicant’s personal statement.',
  conditions: ['U.S. legal residents in grades 9 to 12, college or graduate school, including homeschooled and adult students.',
    'Be in school or plan to attend college or graduate school.'],
  documents: ['Personal statement'], keyRequirements: ['Submit a personal statement'],
}, {
  id: 'ovc-55997290edbc86b9', name: 'Hope for Humanity Scholarship',
  amount: 1000, deadline: '2027-02-10', sourceName: 'The Estevez Group',
  sourceUrl: 'https://www.estevezlawfirm.com/scholarship',
  levels: ['Undergraduate', 'Graduate'],
  description: 'For students pursuing internship or research opportunities with a nonprofit.',
  conditions: ['U.S. citizens age 17 or older with a record of commitment to human rights.',
    'Applicants should have at least a 3.0 GPA. The sponsor may make exceptions for strong humanitarian contributions.'],
  documents: ['Approximately 500-word essay in .docx or PDF', 'Résumé',
    'Confirmation letter from the nonprofit', 'Letter of recommendation', 'Proof of enrollment and GPA'],
  keyRequirements: ['Pursue an internship or research with a nonprofit'],
}].map(award => ({
  country: 'United States', gpa: 0, field: '', tags: [], ...award,
  application: { method: 'Sponsor website', submitter: 'Student', button: 'Open sponsor site', url: award.url ?? award.sourceUrl },
}));

export function withFeaturedAwardFacts(catalog) {
  const remaining = new Map(featuredAwards.map(award => [award.id, award]));
  const updated = catalog.map(award => {
    const reviewed = remaining.get(award.id);
    if (!reviewed) return award;
    remaining.delete(award.id);
    return { ...award, ...reviewed, discoveryStale: false };
  });
  return [...updated, ...remaining.values()];
}
