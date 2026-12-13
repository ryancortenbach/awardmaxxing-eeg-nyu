const portal = 'https://dar.academicworks.com/';
const sponsorCriteria = 'https://www.dar.org/national-society/scholarships/scholarships-1';
const highSchool = ['High school'];
const undergraduate = ['Undergraduate'];
const graduate = ['Graduate'];
const college = [...undergraduate, ...graduate];
const postsecondary = [...college, 'Trade or vocational'];

// Each supported opportunity has a reviewed description and can be used at more than one school.
const opportunities = new Map([
  ['1197', [graduate, 'For students accepted to or enrolled in an accredited medical or osteopathic school.']],
  ['1237', [postsecondary, 'For American Indian students in college or technical training with documented tribal affiliation and financial need.']],
  ['1206', [graduate, 'For students attending an accredited law school with a GPA of at least 3.25.']],
  ['1232', [postsecondary, 'For students accepted into or enrolled in an accredited nursing program who demonstrate financial need.']],
  ['1202', [graduate, 'For graduate students majoring in historic preservation at a U.S. college or university.']],
  ['1241', [college, 'For music students at accredited U.S. schools with a minimum 3.0 GPA and a record of service.']],
  ['1236', [college, 'For students with financial need in an accredited occupational, physical, art, or music therapy program.']],
  ['1234', [highSchool, 'For graduating high school seniors planning concentrated undergraduate study in American history or government.']],
  ['1210', [graduate, 'For students admitted to or pursuing a medical or osteopathic doctorate at an accredited institution, with a minimum 3.25 GPA.']],
  ['1240', [college, 'For college sophomores and above age 25 or older preparing to teach elementary school, with at least a 3.5 GPA.']],
  ['1204', [college, 'For college sophomores and above age 25 or older preparing to teach grades 9 through 12, with at least a 3.5 GPA.']],
  ['1247', [undergraduate, 'For college juniors or seniors studying political science, history, government, or economics.']],
  ['1209', [undergraduate, 'For full-time American Indian undergraduates at two- or four-year schools, with tribal documentation, financial need, and a minimum 3.25 GPA.']],
  ['1213', [graduate, 'For students in qualifying medical, osteopathic, or graduate psychiatric nursing programs.']],
  ['1198', [graduate, 'For women attending medical or osteopathic school with a minimum 3.25 GPA.']],
  ['1208', [[...highSchool, ...undergraduate], 'For children or stepchildren of current dues-paying DAR members. See membership verification and renewal rules.']],
  ['1242', [postsecondary, 'For accredited nursing students with a qualifying DAR membership connection.']],
  ['1203', [graduate, 'For full-time graduate business administration students with a minimum 3.25 GPA.']],
  ['1246', [college, 'For third-year undergraduates or graduate students with at least a 3.0 GPA. The eligible subject rotates by year.']],
  ['1201', [postsecondary, 'For students with financial need attending or admitted to an accredited nursing program. Greater Lowell applicants receive preference.']],
  ['1212', [college, 'For piano or voice students. The application requires an audio performance.']],
  ['1307', [[...highSchool, ...undergraduate], 'For graduating high school seniors and full-time undergraduates pursuing a qualifying business-related degree.']],
  ['1304', [highSchool, 'For graduating Nevada high school students with a 3.25 GPA and at least 40 qualifying volunteer hours.', 'Nevada']],
  ['1310', [highSchool, 'For graduating Tennessee high school students with a 3.25 GPA and at least 40 qualifying volunteer hours.', 'Tennessee']],
  ['1231', [highSchool, 'For graduating high school students with at least a 4.0 GPA who will pursue a degree in American studies.']],
  ['1205', [college, 'For undergraduate or graduate students pursuing an English degree.']],
  ['1230', [college, 'For undergraduate or graduate students pursuing a mathematics degree. The DAR’s award criteria specify mathematics, while the portal description currently says English.']],
  ['1207', [college, 'For undergraduate or graduate students studying natural sciences such as chemistry, physics, biology, or earth science.']],
  ['1233', [highSchool, 'For graduating high school seniors pursuing history at an accredited U.S. institution, with at least a 3.25 GPA.']],
  ['1199', [highSchool, 'For California high school seniors with at least a 3.0 GPA entering an accredited U.S. school to study horticulture.', 'California']],
  ['1235', [graduate, 'For full-time graduate chemistry students at accredited institutions with at least a 3.25 GPA.']],
]);

export async function inspectDarAwards(getText, today, onFailure = () => []) {
  try {
    const html = await getText(portal);
    const text = html.replace(/<\/?strong\b[^>]*>/gi, '');
    if (!/scholarship application is open each year from November 1 through January 31 at 11:59 p\.m\. Hawaii Time/i.test(text)) {
      throw new Error('The common application window could not be confirmed.');
    }
    const awards = [];
    for (const [row] of html.matchAll(/<tr\b[^>]*>[^]*?<\/tr>/gi)) {
      const opportunity = row.match(/href="(\/opportunities\/(\d+))">([^<]+)<\/a>/);
      const metadata = opportunities.get(opportunity?.[2]);
      const window = row.match(/>Deadline<\/span>\s*<span[^>]*>01\/31\/(20\d\d)<\/span>/);
      const money = row.match(/<td[^>]*>\s*(\$[\d,]+|Varies)\s*<\/td>/)?.[1];
      if (!metadata || !window || !money) continue;
      const opens = `${Number(window[1]) - 1}-11-01`;
      const deadline = `${window[1]}-01-31`;
      if (today < opens || today > deadline) continue;
      const [, path, key, title] = opportunity;
      const [levels, description, region] = metadata;
      const name = title.replace(/^NEW!\s*/i, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      awards.push({
        id: 'dar-' + key, name: /scholarship/i.test(name) ? name : name + ' Scholarship',
        deadline, deadlineAt: deadline + 'T23:59:00-10:00',
        amount: Number(money.replace(/[^\d]/g, '')), amountLabel: money === 'Varies' ? 'Varies' : money,
        levels, region, countries: ['United States'], gpa: 0, tags: levels, description,
        sourceName: 'Daughters of the American Revolution', sourceUrl: key === '1230' ? sponsorCriteria : new URL(path, portal).href,
        sourceVerifiedAt: today,
        application: { method: 'DAR AcademicWorks general application', button: 'Open DAR student portal', url: portal },
        conditions: ['Start the shared DAR application with your own account. Each award has additional rules.',
          'The deadline is 11:59 p.m. Hawaii Time. Write the application yourself. The sponsor prohibits generative AI.'],
        documents: ['Personal statement', 'Transcript', 'Proof of U.S. citizenship', 'Activities and achievements', 'Two to four recommendation letters'],
        requiresEligibilityReview: true, status: 'Application dates checked against sponsor',
        manualReason: 'Upload your own recommendation letters and complete the shared application in the DAR portal.',
      });
    }
    return awards;
  } catch (error) {
    console.warn('DAR scholarships could not refresh. ' + error.message);
    return onFailure();
  }
}
