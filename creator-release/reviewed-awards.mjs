const highSchool = ['High school'];
const undergraduate = ['Undergraduate'];
const postsecondary = ['Undergraduate', 'Graduate', 'Trade or vocational'];

// Public sponsor pages reviewed for this application cycle. Date changes require a fresh review.
export const crossSchoolAwards = [{
  id: 'ron-brown-signature-2027', name: 'Ron Brown Signature Scholarship', sourceName: 'Ron Brown Scholar Program',
  sourceUrl: 'https://ronbrown.org/ron-brown-scholarship/', url: 'https://ronbrown.my.site.com/s/',
  deadline: '2026-12-01', amount: 40000, amountLabel: '$10,000 per year for four years', levels: highSchool,
  conditions: ['Black or African American U.S. high school seniors who are U.S. citizens or permanent residents.',
    'Financial need and a record of leadership or service. The award can be used at an accredited four-year college in the United States.'],
}, {
  id: 'hagan-fall-2027', name: 'Hagan Scholarship (Fall Application)', sourceName: 'Hagan Scholarship Foundation',
  sourceUrl: 'https://haganscholarships.org/application/', deadline: '2026-12-01',
  amount: 0, amountLabel: 'Varies with unmet need', levels: highSchool,
  conditions: ['High school graduating class of 2027. Review the sponsor’s eligible college list, financial requirements, and work requirements.',
    'Applicants may apply once across the fall and spring application windows.'],
}, {
  id: 'coolidge-2027', name: 'Coolidge Scholarship', sourceName: 'Calvin Coolidge Presidential Foundation',
  sourceUrl: 'https://coolidgescholars.org/selection-timeline/', url: 'https://coolidgescholars.org/', deadline: '2026-12-01',
  deadlineAt: '2026-12-01T17:00:00-08:00', amount: 0, amountLabel: 'Full ride for four years', levels: highSchool,
  conditions: ['High school juniors or equivalent who are U.S. citizens or permanent residents and entering an accredited U.S. college in fall 2028.',
    'The application and references are due at 5 p.m. Pacific Time.'],
}, {
  id: 'pauahi-postsecondary-2027', name: 'Pauahi Foundation Postsecondary Scholarships', sourceName: 'Pauahi Foundation',
  sourceUrl: 'https://www.pauahi.org/postsecondary-scholarships', url: 'https://extwebets01.ksbe.edu/KAPFApp/',
  deadline: '2026-12-01', amount: 0, amountLabel: 'Varies by fund', levels: postsecondary,
  conditions: ['Use the Pauahi portal to select the funds you qualify for. Residency, enrollment, and other criteria depend on the fund.',
    'The initial application is due December 1. Required supplemental materials are due January 15, 2027.'],
}, {
  id: 'burger-king-scholars-2027', name: 'Burger King Scholars', sourceName: 'Burger King Foundation',
  sourceUrl: 'https://scholarshipamerica.org/scholarship/burgerking/',
  deadline: '2026-12-15', deadlineAt: '2026-12-15T23:59:00-06:00', amount: 60000, amountLabel: '$1,000 to $60,000 by track',
  countries: ['United States', 'Canada'], levels: ['High school', 'Undergraduate', 'Trade or vocational'],
  conditions: ['The community track includes high school seniors in the United States, Canada, Guam, and Puerto Rico. Separate tracks cover existing recipients, employees, and eligible family members.',
    'Only the first 30,000 community applications are reviewed. Track-specific enrollment and GPA rules apply.'],
}, {
  id: 'scholarship-america-dream-2027', name: 'Scholarship America Dream Award', sourceName: 'Scholarship America',
  sourceUrl: 'https://scholarshipamerica.org/scholarship/dreamaward/', deadline: '2026-12-17',
  deadlineAt: '2026-12-17T15:00:00-06:00', amount: 10000, amountLabel: 'Up to $10,000, renewable', gpa: 3, levels: undergraduate,
  conditions: ['Current undergraduates age 17 or older pursuing a first associate or bachelor’s degree full-time at an accredited U.S. school in 2027–28.',
    'Financial need and a minimum 3.0 GPA. U.S. citizens, permanent residents, and DACA recipients may apply.'],
}, {
  id: 'equitable-excellence-2027', name: 'Equitable Excellence Scholarship', sourceName: 'Equitable Foundation',
  sourceUrl: 'https://scholarshipamerica.org/scholarship/equitableexcellence/', deadline: '2026-12-22',
  deadlineAt: '2026-12-22T15:00:00-06:00', amount: 5000, amountLabel: '$5,000 per year, renewable', gpa: 2.5, levels: highSchool,
  conditions: ['Public high school seniors in the 50 U.S. states, District of Columbia, or Puerto Rico with at least a 2.5 GPA.',
    'Plan to attend an accredited U.S. two- or four-year college full-time and show a commitment to helping other students pursue further education.'],
}, {
  id: 'baffinland-student-2027', name: 'Baffinland Student Scholarship', sourceName: 'Baffinland Iron Mines',
  sourceUrl: 'https://www.baffinland.com/_resources/news/nr-20261113.pdf', deadline: '2027-01-04', amount: 5000,
  amountLabel: 'CA$5,000 each (five awards)', levels: postsecondary, countries: ['Canada'], region: 'Nunavut',
  method: 'Sponsor application package', button: 'Open application instructions',
  conditions: ['Nunavut Inuit enrolled under the Nunavut Agreement. Priority depends on community and field of study.',
    'Open the application package from the sponsor’s announcement.'],
}, {
  id: 'live-mas-2027', name: 'Live Más Scholarship', sourceName: 'Taco Bell Foundation',
  sourceUrl: 'https://tacobellfoundation.org/live-mas-scholarship/', url: 'https://apply.mykaleidoscope.com/program/livemas2027',
  deadline: '2027-01-05', deadlineAt: '2027-01-05T17:00:00-08:00', amount: 25000, amountLabel: '$5,000, $10,000, or $25,000',
  levels: ['High school', 'Undergraduate', 'Trade or vocational'],
  conditions: ['Ages 16 to 26. Attend or plan to attend an eligible college, university, or vocational program. Review residency and employee-track rules.',
    'Submit a video or essay about your passion, community, and plans.'],
}, {
  id: 'amazon-future-engineer-2027', name: 'Amazon Future Engineer Scholarship', sourceName: 'Amazon Future Engineer',
  sourceUrl: 'https://scholarshipamerica.org/scholarship/amazonfutureengineer/', deadline: '2027-01-05',
  deadlineAt: '2027-01-05T15:00:00-06:00', amount: 40000, amountLabel: 'Up to $40,000', levels: highSchool,
  conditions: ['U.S. high school seniors pursuing an eligible computing or engineering degree. Review the sponsor’s financial need and U.S. work authorization requirements.',
    'The award includes an opportunity for a paid Amazon internship.'],
}, {
  id: 'ge-reagan-2027', name: 'GE-Reagan Foundation Scholarship', sourceName: 'Ronald Reagan Presidential Foundation and Institute',
  sourceUrl: 'https://www.reaganfoundation.org/education/ge-reagan-foundation-scholarship',
  url: 'https://apply.mykaleidoscope.com/program/GEReagan2027Scholarship', deadline: '2027-01-07', deadlineAt: '2027-01-07T15:00:00-05:00',
  amount: 40000, amountLabel: 'Up to $40,000', levels: highSchool,
  conditions: ['U.S. high school seniors graduating in winter 2026 or spring 2027 who plan to pursue a full-time bachelor’s degree at an accredited U.S. institution.',
    'Review the sponsor’s citizenship, grades, and leadership requirements.'],
}, {
  id: 'dell-scholars-2027', name: 'Dell Scholars Program', sourceName: 'Michael & Susan Dell Foundation',
  sourceUrl: 'https://www.dellscholars.org/students/', deadline: '2027-01-12',
  amount: 20000, amountLabel: '$20,000 plus student support', levels: highSchool, gpa: 2.4, region: 'Texas',
  conditions: ['Texas high school seniors who participated in an approved readiness program in grades 11 and 12.',
    'Pell Grant eligibility, a 2.4 GPA, and plans to attend an accredited four-year public college in Texas.'],
}, {
  id: 'jackie-robinson-2027', name: 'Jackie Robinson Foundation Scholarship', sourceName: 'Jackie Robinson Foundation',
  sourceUrl: 'https://jackierobinson.org/apply/', url: 'https://connect.jackierobinson.org/apply/?sr=2b0e2158-b8d1-42d8-bf59-cb30db9eb796',
  deadline: '2027-01-14', deadlineAt: '2027-01-14T17:00:00-05:00', amount: 35000, amountLabel: 'Up to $35,000 over four years', levels: highSchool,
  conditions: ['Graduating high school seniors who are U.S. citizens with financial need, academic achievement, leadership, and community service.',
    'Plan to attend a foundation-approved four-year college. The application, recommendation, and CSS Profile are due together.'],
}, {
  id: 'santa-cruz-community-foundation-2027', name: 'Santa Cruz County Community Foundation Scholarships', sourceName: 'Community Foundation Santa Cruz County',
  sourceUrl: 'https://www.cfscc.org/scholarships', deadline: '2027-01-28', deadlineAt: '2027-01-28T23:59:00-08:00',
  amount: 0, amountLabel: 'Varies by fund', region: 'California', levels: ['High school', 'Undergraduate', 'Trade or vocational'],
  conditions: ['A shared application for Santa Cruz County students. Each fund sets its own school, residency, or other eligibility requirements.',
    'Open the student portal and review the fund list on the foundation’s scholarship page.'],
}, {
  id: 'noaa-hollings-2027', name: 'Ernest F. Hollings Undergraduate Scholarship', sourceName: 'NOAA Office of Education',
  sourceUrl: 'https://www.noaa.gov/office-education/undergraduate-scholarships', url: 'https://oedwebdbapps.iso.noaa.gov/uspa/',
  deadline: '2027-01-31', deadlineAt: '2027-01-31T23:59:00-05:00', amount: 19000,
  amountLabel: '$9,500 per year for two years plus paid internship', levels: undergraduate, gpa: 3,
  conditions: ['U.S. citizens studying in a discipline related to NOAA’s work, with at least a 3.0 GPA and a projected graduation date between December 2028 and August 2029.',
    'Eligible pathways include certain community college transfers and third-year students in five-year degree programs.'],
}, {
  id: 'indspire-building-brighter-futures-2027', name: 'Indspire Building Brighter Futures', sourceName: 'Indspire',
  sourceUrl: 'https://indspire.ca/apply-now/', url: 'https://indspire.microsoftcrmportals.com/', countries: ['Canada'],
  deadline: '2027-02-01', amount: 0, amountLabel: 'Varies by fund', levels: postsecondary,
  conditions: ['First Nations, Inuit, and Métis students in qualifying postsecondary or skilled trades studies.',
    'One application is considered across eligible Indspire awards. Review the required Indigenous registration and enrollment documentation.'],
}, {
  id: 'invested-success-2027', name: 'INvestEd Success Scholarship', sourceName: 'Central Indiana Community Foundation',
  sourceUrl: 'https://www.cicf.org/scholarships/', url: 'https://www.cicf.org/invested-success-scholarship-application/',
  deadline: '2027-02-05', amount: 5000, amountLabel: 'Up to $5,000', region: 'Indiana', levels: undergraduate,
  conditions: ['College juniors and seniors with an aid gap at eligible four-year colleges and universities in Indiana.',
    'Review the foundation’s residency and remaining financial need requirements.'],
}, {
  id: 'niche-no-essay-november-2026', name: 'Niche $2,000 No Essay Scholarship', sourceName: 'Niche',
  sourceUrl: 'https://www.niche.com/colleges/scholarships/no-essay-scholarship/', deadline: '2026-11-30',
  amount: 2000, amountLabel: '$2,000 drawing', levels: [...highSchool, ...postsecondary], method: 'Scholarship drawing entry',
  conditions: ['High school and college students, plus prospective college or graduate students. Check the U.S. status rules.',
    'The sponsor selects the winner by random drawing. An applicant account is required.'],
}, {
  id: 'sallie-no-essay-november-2026', name: 'Sallie $2,000 No Essay Scholarship', sourceName: 'Sallie',
  sourceUrl: 'https://www.sallie.com/scholarships/no-essay', deadline: '2026-11-30',
  amount: 2000, amountLabel: '$2,000 drawing', levels: ['High school', 'Undergraduate'], method: 'Scholarship drawing entry',
  conditions: ['Legal residents of the United States age 16 or older who meet an eligible enrollment or intended-enrollment category.',
    'Complete the sponsor’s entry form. The sponsor runs a monthly drawing.'],
}, {
  id: 'scholarships360-no-essay-2027', name: 'Scholarships360 $10,000 No Essay Scholarship', sourceName: 'Scholarships360',
  sourceUrl: 'https://scholarships360.org/scholarships/search/10000-no-essay-scholarship/', deadline: '2027-06-30',
  amount: 10000, amountLabel: '$10,000', levels: [...highSchool, ...postsecondary, 'Continuing or nontraditional'],
  conditions: ['U.S. citizens and permanent residents in high school, college, graduate school, or technical or vocational study.',
    'Apply with a Scholarships360 account. June 30 is the last deadline in the sponsor’s rolling 2027 cycle.'],
}].map(({ url, method, button, ...award }) => ({
  countries: ['United States'], gpa: 0, tags: award.levels, ...award,
  description: award.conditions[0], sourceVerifiedAt: '2026-11-22', documents: [],
  requiresEligibilityReview: true, status: 'Application dates checked against sponsor',
  application: { method: method ?? 'Sponsor application', url, button: button ?? (url ? 'Open application' : 'Open sponsor instructions') },
  manualReason: 'Review the sponsor’s requirements and complete the student application on the official site.',
}));
