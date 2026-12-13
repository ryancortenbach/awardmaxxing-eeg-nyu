import { load } from 'cheerio';

const calendar = new URL('https://www.ucalgary.ca/registrar/finances/awards/calendar');
const admission = new URL('https://discover.ucalgary.ca/portal/fallfaq');
const portal = 'https://my.ucalgary.ca/';
const school = { name: 'University of Calgary', slug: 'calgary', country: 'CA', province: 'AB', aliases: ['UCalgary', 'U of C'] };
const cad = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const prestige = 'High School Prestige Awards';
const entrance = 'High School Awards';
const domestic = 'Canadian citizenship or permanent residency is required.';
const commute = 'Your permanent home must be within 100 km of Calgary’s city centre.';
const beyond = 'Your permanent home and graduating high school must be at least 100 km from Calgary’s city centre.';
const engineering = ['Engineering'];
const business = ['Business Administration'];
const computing = ['Computer Science'];

// Source amounts are per first award period. Renewal requirements are listed separately.
const listings = [
  ['john-and-mary-petrie-chancellors-scholarship', prestige, 15000, 'renewable', [],
    'For first-year students with strong academics and a record of leadership at school or in the community.',
    [domestic, 'Renewal requires 30 units, a 3.20 GPA, and an annual record of extracurricular involvement.'],
    /any undergraduate faculty.*3\.20.*leadership.*Canadian citizens or Permanent Residents/i],
  ['ena-lee-leaders-business-scholarship', prestige, 20000, 'renewable', business,
    'For incoming Haskayne BCom students with strong academics and demonstrated leadership.',
    [domestic, 'Renewal requires at least 30 units and a 3.20 GPA.'],
    /Bachelor of Commerce.*3\.20.*leadership.*Canadian Citizen or Permanent Resident/i],
  ['richard-and-lois-haskayne-legacy-scholarship', prestige, 25000, 'renewable', business,
    'For incoming Haskayne BCom students who show academic achievement and involvement in school or community life.',
    [domestic, 'Renewal requires at least 30 units and a 3.20 GPA.'],
    /Bachelor of Commerce.*3\.20.*leadership.*Canadian citizen or Permanent Resident/i],
  ['ted-rogers-legacy-scholarship', prestige, 25000, 'renewable', [],
    'For high school students entering the Faculty of Science or the Schulich School of Engineering who show leadership.',
    [domestic, 'Renewal requires an eligible computing major, at least 24 units, and a 3.20 GPA.'],
    /Faculty of Science or Schulich School of Engineering.*Data Science.*3\.20.*leadership.*Canadian citizen or permanent resident/i],
  ['seymour-schulich-academic-excellence-entrance-scholarship-calgary-area-residents', prestige, 15200, 'renewable', engineering,
    'For first-year Schulich engineering students with exceptional academic achievement and a home near Calgary.',
    [commute, 'International students may apply. Renewal requires full-time engineering study and a 3.00 GPA.'],
    /Schulich School of Engineering.*3\.00.*Exceptional academic merit.*within 100 kilometres.*International students/i],
  ['seymour-schulich-academic-excellence-entrance-scholarship-students-outside-calgary-area', prestige, 30400, 'renewable', engineering,
    'For incoming Schulich engineering students from outside the Calgary area who show exceptional academic achievement.',
    [beyond, 'International students may apply. Eligible renewals are CA$22,700 in the second and third years.'],
    /Schulich School of Engineering.*22,700.*3\.00.*Exceptional academic merit.*at least 100 kilometres.*International students/i],
  ['seymour-schulich-community-serviceentrepreneurial-entrance-award-calgary-area-residents', prestige, 15200, 'renewable', engineering,
    'For incoming engineering students near Calgary who show academic merit and contribute to school, community service, or entrepreneurship.',
    [commute, 'International students may apply. Renewal requires continued service or entrepreneurial work and a 2.70 GPA.'],
    /Schulich School of Engineering.*2\.70.*continued service.*entrepreneurial talent.*within 100 kilometres.*International students/i],
  ['seymour-schulich-community-serviceentrepreneurial-entrance-award-students-outside-calgary-area', prestige, 30400, 'renewable', engineering,
    'For incoming engineering students from outside Calgary who show academic merit and contribute to school, community service, or entrepreneurship.',
    [beyond, 'International students may apply. Eligible renewals of CA$22,700 require continued service or entrepreneurial work and a 2.70 GPA.'],
    /Schulich School of Engineering.*22,700.*2\.70.*continued service.*entrepreneurial talent.*at least 100 kilometres.*International students/i],
  ['kennedy-scholars-academic-excellence-scholarship-calgary', prestige, 15000, 'renewable', computing,
    'For incoming computer science students near Calgary who show academic strength, leadership, and interest in innovation.',
    [commute, domestic, 'Renewal requires continued computer science enrolment, 30 units, and a 3.20 GPA.'],
    /majoring in Computer Science.*3\.20.*innovation.*Canadian citizen or Permanent Resident.*within 100 kilometres/i],
  ['kennedy-scholars-academic-excellence-scholarship-outside-calgary', prestige, 25000, 'renewable', computing,
    'For incoming computer science students outside Calgary who show academic strength, leadership, and interest in innovation.',
    [beyond, domestic, 'Renewal requires continued computer science enrolment, 30 units, and a 3.20 GPA.'],
    /majoring in Computer Science.*3\.20.*innovation.*Canadian citizen or Permanent Resident.*at least 100 kilometres/i],
  ['university-calgary-international-entrance-scholarship', prestige, 20000, 'renewable', [],
    'For incoming international students who pay international tuition and meet the university’s English proficiency requirement.',
    ['Selection considers academic merit. Renewal requires continued international tuition status, at least 24 units, and a 2.60 GPA.'],
    /international students entering first year.*English Language Proficiency.*2\.60.*international tuition fees.*Academic merit/i],
  ['viscount-bennett-entrance-scholarship', entrance, 1000, '', [],
    'For incoming students with strong academics and a qualifying history in Calgary or Banff National Park.',
    ['Applicants need five consecutive years of residence in Calgary, within 32 km of Calgary, or in Banff National Park. The university considers personal qualities.'],
    /entering first year.*Academic merit.*Good character.*at least five consecutive years.*32 kilometers.*Banff National Park/i],
  ['gerald-roberts-mortimer-and-victor-emanuel-mortimer-entrance-bursary', entrance, 1725, 'up to', [],
    'For incoming students with academic merit and financial need who attended an eligible high school in the Calgary judicial district.',
    ['Applicants must have spent at least two consecutive years at a high school in the district outside the city of Calgary.'],
    /entering first year.*Judicial District of Calgary.*excluding the City of Calgary.*two consecutive years.*Academic merit.*Financial need/i],
  ['john-d-petrie-memorial-entrance-bursary', entrance, 6000, 'up to, renewable', [],
    'For incoming Alberta residents with financial need and academic merit.',
    [domestic, 'Renewal requires at least 24 units and a 2.00 GPA.'],
    /entering first year.*2\.00.*Financial need.*Academic merit.*Permanent Residents.*Alberta residents/i],
  ['ec-ted-eddy-alumni-entrance-scholarship', entrance, 2100, 'up to', [],
    'For incoming students who graduated from a Calgary high school and demonstrate academic merit.',
    [], /entering undergraduate student.*Academic merit.*Graduated from a Calgary high school/i],
  ['denise-lindsay-gerwing-memorial-entrance-bursary', entrance, 2800, 'up to', [],
    'For first-year students with financial need, academic merit, and a record of volunteering and community service.',
    [], /entering first year.*Academic merit.*Financial need.*volunteer activities.*Our Lady of the Rockies.*Saint Mary/i,
    ['Graduates of Our Lady of the Rockies School or Saint Mary’s High School in Calgary receive preference.']],
  ['frank-speakman-memorial-entrance-bursary-english', entrance, 3000, 'up to', ['English'],
    'For incoming Faculty of Arts students majoring in English who demonstrate financial need and academic merit.',
    [], /entering first year.*Faculty of Arts.*majoring in English.*Academic merit.*Financial need/i],
  ['ucalgary-chinese-students-scholars-association-uccssa-entrance-award', entrance, 2500, '', [],
    'For incoming international undergraduates with strong academic performance and community or volunteer work.',
    [], /international undergraduate student entering first year.*Academic merit.*community service\/volunteerism/i],
  ['bob-grainger-entrance-bursary', entrance, 5500, 'up to', [],
    'For incoming students with financial need, academic merit, and extracurricular involvement.',
    [], /entering first year.*Academic merit.*Financial need.*Extra-curricular activities/i],
  ['first-generation-scholars-award', entrance, null, '', [],
    'For incoming students with a first-generation, refugee, or child or youth in care eligibility pathway.',
    ['Applicants must begin full-time study in a first-entry program without a previous post-secondary credential.',
      'The award is open to Canadian citizens, permanent residents, and refugees. Check how UCalgary defines first-generation status and care experience.'],
    /first-entry degree.*post-secondary credential.*Canadian citizen, permanent resident or refugee.*Child or Youth in Care.*refugee to Canada/i],
];

const normalize = value => value.replace(/\s+/g, ' ').trim();
const yearFrom = text => text.match(/submitted a fall (20\d{2}) admission application/i)?.[1];

function windows(calendarHtml, admissionHtml) {
  const dates = load(calendarHtml);
  const info = normalize(load(admissionHtml)('body').text());
  const year = Number(yearFrom(info));
  const prior = year - 1;
  const tableHas = (label, close) => dates('main tr').toArray().some(row => {
    const cells = dates(row).children('td, th').slice(0, 3).map((_, cell) => normalize(dates(cell).text())).get();
    return cells.join('|') === [label, 'Oct. 1', close].join('|');
  });
  const announced = new RegExp('Prestige Award by December 1, ' + prior + '.{0,100}High School Awards and Bursaries application by March 1, ' + year, 'i');
  if (!year || !announced.test(info) || !tableHas('Prestige Awards', 'Dec. 1') || !tableHas(entrance, 'March 1')) {
    throw new Error('UCalgary’s calendar and admission dates disagree.');
  }
  return { opens: prior + '-10-01', [prestige]: prior + '-12-01', [entrance]: year + '-03-01' };
}

function readAward(html, listing, source, deadline, today) {
  const [slug, application, value, type, fields, description, conditions, requirements, preferences = []] = listing;
  const $ = load(html);
  const main = $('main');
  const detail = label => main.find('h4').filter((_, node) => normalize($(node).text()) === label).next();
  const name = normalize(main.find('h2').first().text());
  const publishedAmount = normalize(detail('Award value').text()).toLowerCase().replaceAll(',', '');
  const expectedAmount = value === null ? 'variable' : (type.startsWith('up to') ? 'up to ' : '') + '$' + value +
    (type.endsWith('renewable') ? ' (renewable)' : '');
  const rules = detail('Award description').children('li').map((_, item) => normalize($(item).text())).get().join(' ');
  if (!name || publishedAmount !== expectedAmount || normalize(detail('Application to apply for').text()) !== 'My UCalgary Portal: ' + application ||
    !requirements.test(rules) || !/Year entering:\s*1st/i.test(normalize(main.text()))) {
    throw new Error('The published amount, criteria, or application changed.');
  }
  const amountLabel = value === null ? 'Varies' : (type.startsWith('up to') ? 'Up to ' : '') + cad.format(value) +
    (type.endsWith('renewable') ? ' (renewable)' : '');
  const essayRequirements = application === prestige ? 'Complete the required essay questions in the prestige application.' : undefined;
  return {
    id: 'ca-ucalgary-' + slug, name, currency: 'CAD', amount: value ?? 0, amountLabel, deadline,
    levels: ['High school', 'Undergraduate'], fields, gpa: 0, country: 'Canada', countries: ['Canada'], region: 'Alberta',
    requiredSchool: school, prospective: { levels: ['High school'] },
    description, conditions: [...conditions, 'Submit a University of Calgary admission application before applying for entrance awards.'],
    preferences, sourceName: school.name, sourceUrl: source.href, sourceVerifiedAt: today,
    documents: ['UCalgary entrance awards application', ...(essayRequirements ? ['Prestige essay questions'] : [])],
    essayRequirements, tags: ['Canada', 'Alberta', school.name, ...fields], requiresEligibilityReview: true,
    status: 'Application window and rules checked against UCalgary',
    manualReason: 'Complete the entrance awards sections in the University of Calgary Student Centre.',
    application: { method: 'UCalgary Student Centre', url: portal, submitter: 'Applicant' },
  };
}

export async function inspectUCalgaryAwards(readText, today, onFailure = () => []) {
  let dates;
  try {
    dates = windows(...await Promise.all([readText(calendar), readText(admission)]));
  } catch (error) {
    console.warn('UCalgary award dates could not refresh. ' + error.message);
    return onFailure();
  }
  if (today < dates.opens || today > dates[entrance]) return [];
  const current = listings.filter(([, application]) => today <= dates[application]);
  const results = [];
  for (let start = 0; start < current.length; start += 4) {
    results.push(...await Promise.all(current.slice(start, start + 4).map(async listing => {
      const [slug, application] = listing;
      const source = new URL('/registrar/awards/' + slug, calendar);
      try {
        return [readAward(await readText(source), listing, source, dates[application], today)];
      } catch (error) {
        console.warn('UCalgary ' + slug + ' could not refresh. ' + error.message);
        return onFailure('ca-ucalgary-' + slug);
      }
    })));
  }
  return results.flat();
}
