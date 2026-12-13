import { load } from 'cheerio';

const nursingSource = new URL('https://uca.edu/nursing/scholarships/');
const foundationSource = new URL('https://uca.edu/foundation/scholarships/');
const portal = 'https://uca.academicworks.com/';
const school = { name: 'University of Central Arkansas', slug: 'central-arkansas', aliases: ['UCA'] };
const undergraduate = ['Undergraduate'];
const graduate = ['Graduate'];
const nursing = ['Nursing'];

const opportunities = [
  ['5932', 'Ashcraft Nursing Scholarship', undergraduate, nursing, 2.75,
    'For UCA BSN seniors and RN-to-BSN students from underrepresented groups who demonstrate financial need.',
    ['Applicants must be U.S. citizens and in good standing with the School of Nursing.',
      'RN-to-BSN applicants need at least six hours of nursing coursework.'],
    /BSN senior or RN to BSN.*underrepresented.*financial need.*6 or more hours/i],
  ['6189', 'Riggs Ashcraft Nursing Scholarship', undergraduate, nursing, 2.75,
    'For UCA junior BSN nursing students from underrepresented groups who demonstrate financial need.',
    ['Applicants must be U.S. citizens and in good standing with the School of Nursing.',
      'RN-to-BSN applicants need at least six hours of nursing coursework.'],
    /junior BSN.*underrepresented.*financial need.*6 or more hours/i],
  ['5889', 'Dustin Bailey Memorial Scholarship', undergraduate, nursing, 2.75,
    'For full-time UCA nursing juniors and seniors who are Arkansas residents.',
    [], /full-time junior or senior.*nursing.*residents of Arkansas/i, ['Financial need receives preference.']],
  ['5670', 'Elizabeth Blankenship Family Endowed Scholarship for Nursing', undergraduate, nursing, 3,
    'For nursing juniors and seniors fully admitted to the UCA School of Nursing.',
    [], /junior or senior.*fully admitted to the UCA School of Nursing/i, ['Single parents and students with financial need receive preference.']],
  ['6318', 'Sandy K. DeSalvo Nursing Scholarship', undergraduate, nursing, 3,
    'For UCA undergraduates studying nursing full-time.',
    [], /full-time undergraduate.*majoring in Nursing/i, ['Financial need receives preference.']],
  ['5973', 'Clara M. Forsberg Nursing Scholarship', undergraduate, nursing, 3.3,
    'For full-time nursing juniors and seniors at UCA.',
    [], /full-time junior or senior nursing students/i, ['The committee may prefer students who receive no other UCA scholarships.']],
  ['6270', 'Dr. Lauretta Koenigseder Scholarship', undergraduate, nursing, 0,
    'For full-time UCA nursing juniors and seniors.',
    [], /full-time junior or senior nursing students.*financial need shall be considered/i, ['The committee considers financial need.']],
  ['6353', 'Bonin-Meaux Endowed Scholarship for Nurse Educators', graduate, nursing, 3,
    'For students accepted into the UCA MSN Nurse Educator program.',
    ['The application asks whether you serve as adjunct faculty in the School of Nursing.'],
    /accepted into the MSN Nurse Educator program/i, ['Financial need and adjunct faculty service may influence selection.']],
  ['6399', 'Freeman Global Opportunity in Nursing Scholarship', undergraduate, nursing, 0,
    'For full-time UCA BSN students who demonstrate financial need.',
    ['Applicants must have participated in global mission work or plan to participate.'],
    /BSN Nursing Program.*financial need.*global mission work.*preference to international students/i, ['International students receive first preference.']],
  ['6196', 'Lori and Jeff Standridge Health Sciences Scholarship', undergraduate, ['Nursing', 'Health Sciences'], 0,
    'For full-time UCA juniors and seniors majoring in nursing or health sciences who want to lead in health care.',
    ['The application includes written questions about your goals and approach to improving health care.'],
    /full-time juniors or seniors.*Nursing or Health Sciences.*health care leaders/i],
];

const normalized = value => value.replace(/\s+/g, ' ').trim();
const pageText = $ => normalized($('main').text() || $('body').text());
const longDate = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
function isoDate(value) {
  const date = new Date(value + ' UTC');
  if (Number.isNaN(date.getTime()) || longDate.format(date) !== value) throw new Error('Invalid sponsor date.');
  return date.toISOString().slice(0, 10);
}

function readOpportunity(html, entry, source, deadline, today) {
  const [key, name, levels, fields, gpa, description, conditions, requirements, preferences = []] = entry;
  const $ = load(html);
  const heading = $('h3').filter((_, node) => normalized($(node).text()) === name);
  const eligibility = normalized(heading.parent().text());
  const detail = label => normalized($('dt').filter((_, node) => normalized($(node).text()) === label).next('dd').text());
  const [year, month, day] = deadline.split('-');
  const reportedGpa = eligibility.match(/\b(?:GPA|grade point average) of (\d(?:\.\d{1,2})?)(?!\d)/i)?.[1];
  if (heading.length !== 1 || !requirements.test(eligibility) || (reportedGpa ? Number(reportedGpa) : 0) !== gpa ||
    detail('Award') !== 'Varies' || detail('Deadline') !== `${month}/${day}/${year}`) {
    throw new Error('The published eligibility, award, or deadline changed.');
  }
  const supplemental = detail('Supplemental Questions');
  const general = /completed General Application/i.test(pageText($));
  if (!supplemental && !general) throw new Error('The published application instructions changed.');
  return {
    id: 'uca-' + key, name, sourceName: 'University of Central Arkansas Foundation', sourceUrl: source.href,
    sourceVerifiedAt: today, deadline, amount: 0, amountLabel: 'Varies', levels, fields, gpa, description,
    country: 'United States', countries: ['United States'], region: 'Arkansas', requiredSchool: school,
    verifiedEligibilityPaths: [{ state: 'AR', fields: ['nursing'] }],
    conditions: [...conditions, ...(gpa ? ['Minimum cumulative GPA of ' + gpa.toLocaleString('en-US', { minimumFractionDigits: 1 }) + '.'] : []),
      'Current or admitted UCA students must plan to attend in the next academic year.',
      'Applicants with U.S. citizenship or permanent residency need a FAFSA on file with UCA.'],
    preferences,
    documents: ['UCA Foundation general application', ...(supplemental ? ['Supplemental questions'] : [])],
    tags: [...levels, ...fields, 'Arkansas', school.name], requiresEligibilityReview: true,
    status: 'Application dates and requirements checked against UCA',
    application: { method: 'UCA Foundation AcademicWorks', button: 'Open UCA scholarship application', url: portal },
    manualReason: 'Use your UCA account to apply. Students who are U.S. citizens or permanent residents must have a FAFSA on file with UCA.',
  };
}

export async function inspectUcaNursingAwards(readText, today, onFailure = () => []) {
  let deadline;
  try {
    const [nursingHtml, foundationHtml] = await Promise.all([readText(nursingSource), readText(foundationSource)]);
    const program = load(nursingHtml);
    const foundation = load(foundationHtml);
    const dates = pageText(program).match(/Application Dates:\s*([A-Za-z]+ \d{1,2}, \d{4})\s*[–—-]\s*([A-Za-z]+ \d{1,2}, \d{4})/);
    if (!dates || !foundation('a[href="https://uca.academicworks.com/"]').length) throw new Error('The application window or portal link changed.');
    const opens = isoDate(dates[1]);
    deadline = isoDate(dates[2]);
    if (opens > deadline || !pageText(foundation).includes(dates[2])) throw new Error('UCA’s program and foundation dates disagree.');
    if (today < opens || today > deadline) return [];
  } catch (error) {
    console.warn('UCA nursing scholarships could not refresh. ' + error.message);
    return onFailure();
  }

  const results = await Promise.all(opportunities.map(async entry => {
    const source = new URL('opportunities/' + entry[0], portal);
    try {
      return [readOpportunity(await readText(source), entry, source, deadline, today)];
    } catch (error) {
      console.warn('UCA ' + entry[0] + ' could not refresh. ' + error.message);
      return onFailure('uca-' + entry[0]);
    }
  }));
  return results.flat();
}
