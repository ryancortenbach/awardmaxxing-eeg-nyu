import { searchText } from './public/catalog.mjs';
import catalog from './public-community-foundation-awards.json' with { type: 'json' };

const cycle = '2027–28';
const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const sites = [
  {
    id: 'wyoming', region: 'Wyoming', slug: 'community-foundation', timeZone: 'America/Denver',
    sponsor: 'Wyoming Community Foundation', opens: '2026-10-01', deadline: '2027-03-01',
    portal: 'https://wycf.org/grants-scholarships/scholarships/scholarship-directory',
    instructions: 'https://wycf.org/grants-scholarships/scholarships',
    application: 'https://www.grantinterface.com/Home/Logon?urlkey=wyomingscholarships',
    directions: 'Submit the WYCF Common Scholarship Application, then review the fund’s page for any supplemental questions or other materials.',
  },
  {
    id: 'ozarks', region: 'Missouri', slug: 'community-foundation-of-the-ozarks', timeZone: 'America/Chicago',
    sponsor: 'Community Foundation of the Ozarks', opens: '2027-01-01', deadline: '2027-03-14',
    portal: 'https://www.cfozarks.org/resources/scholarship-criteria',
    instructions: 'https://www.cfozarks.org/take-action-apply-for-scholarships',
    application: 'https://www.grantinterface.com/Home/Logon?urlkey=cfozarksscholarships',
    directions: 'Complete the foundation’s universal application, then review your matches and check whether this fund asks for supplemental materials.',
  },
];

export const communityFoundationCatalogs = sites.map(site => {
  const { id, region, slug, timeZone, sponsor, opens, deadline, portal, instructions, application, directions } = site;
  const schoolPath = '/scholarships/' + region.toLowerCase();
  const path = schoolPath + '/' + slug;
  const title = sponsor + ' scholarships';
  const portalDayFormat = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone });
  const applicationLabel = 'Open the foundation application';
  return {
    school: sponsor, schoolPath, name: region + ' scholarships', path, title, portal,
    communityProgram: {
      heading: 'Browse ' + sponsor + ' scholarships',
      summary: `For ${cycle}, applications open ${dates.format(new Date(opens))} and close ${dates.format(new Date(deadline))}.`,
      description: `Find ${sponsor} scholarship amounts, eligibility, and application dates for ${cycle}.`,
      application, instructions, applicationLabel,
    },
    awards: catalog.foundations[id].map(([slug, name, url, amountLabel, sourceAmount, eligibility, documents]) => ({
      id: slug, name, path: '/scholarship/' + slug, verified: catalog.checked, open: false,
      categoryPath: path, categoryName: title, sourceName: sponsor, url: url ?? portal,
      opens, deadline, portalDayFormat, portalSignIn: application, applicationGuide: instructions,
      applicationLabel, communityProgram: true,
      amountLabel, sourceAmount, eligibility, documents,
      description: `${sponsor} includes ${name} in its ${cycle} scholarship catalog. Each fund has its own eligibility rules within the foundation’s shared application.`,
      method: ['Foundation scholarship application', directions],
      search: searchText([name, ...eligibility.flatMap(([, terms]) => terms)].join(' ')),
    })),
  };
});
