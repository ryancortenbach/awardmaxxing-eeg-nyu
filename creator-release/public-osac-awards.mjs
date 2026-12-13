import { searchText } from './public/catalog.mjs';
import catalog from './public-osac-awards.json' with { type: 'json' };

const sponsor = 'Oregon Student Aid';
const cycle = '2027–28';
const deadline = '2027-03-01';
const cutoff = '2027-03-01T23:59:00-08:00';
const cutoffLabel = '11:59 p.m. Pacific time';
const portal = 'https://osacapps.hecc.oregon.gov/Catalog/Default.aspx';
const application = 'https://app.oregonstudentaid.gov/';
const instructions = 'https://www.oregonstudentaid.gov/scholarships/osac-scholarship-application/';
const title = 'Oregon OSAC scholarships';
const state = '/scholarships/oregon';
export const osacCatalogPath = state + '/osac';

export const osacAwardCatalog = {
  school: sponsor, schoolPath: state, name: 'Oregon scholarships', path: osacCatalogPath, title, portal,
  stateProgram: {
    heading: 'Search Oregon’s OSAC scholarships',
    summary: `The ${cycle} OSAC application deadline is March 1, 2027 at ${cutoffLabel}.`,
    description: 'Look up Oregon Student Aid scholarships by name or fund number. Add the funds you choose to your OSAC application.',
    application, instructions,
  },
  awards: catalog.awards.map(([id, number, name, facts, documents]) => ({
    id, name, number, path: '/scholarship/' + id, verified: catalog.checked, open: false,
    categoryPath: osacCatalogPath, categoryName: title, sourceName: sponsor, url: portal,
    deadline, amountLabel: '', portalCutoff: cutoff, portalCutoffLabel: cutoffLabel, portalSignIn: application,
    applicationGuide: instructions, applicationLabel: 'Open the OSAC application', stateProgram: true,
    description: `Oregon Student Aid lists ${name} as fund ${number} in its ${cycle} OSAC scholarship catalog.`,
    method: ['OSAC scholarship application',
      `Find fund ${number} in the OSAC catalog and check its full eligibility rules. Add the fund in the OSAC Student Portal, then submit your application and the listed materials by the final deadline.`],
    eligibility: [['Fund number', [number]], ...facts], documents, search: searchText(name),
  })),
};
