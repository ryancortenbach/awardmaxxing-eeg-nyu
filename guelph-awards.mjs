import { searchText } from './public/catalog.mjs';
import catalog from './public-guelph-award-catalog.json' with { type: 'json' };

const school = 'University of Guelph';
const schoolDirectory = '/scholarships/canada/schools';
const schoolPath = schoolDirectory + '/guelph';
const path = schoolPath + '/award-catalog';
const title = 'University of Guelph award catalog';
const undergraduate = 'https://www.uoguelph.ca/regweb/studentfinance/apps/awards';
const graduate = 'https://www.uoguelph.ca/registrar/studentfinance/apps/grawards';
const levels = new Map([['under', 'Undergraduate'], ['grad', 'Graduate']]);

function consideration(requirements) {
  if (requirements.length === 1 && requirements[0] === 'No Application Required') {
    return ['Automatic consideration', 'The university’s listing says no separate application is required. Read the official record for the selection rules.'];
  }
  if (requirements.length === 1 && requirements[0] === 'Nomination') {
    return ['Nomination', 'The university lists nomination as the route to consideration. Check the official record for who can nominate students and what to send.'];
  }
  return ['University application', 'The university lists the following application materials or steps. ' + requirements.join(' · ') + '.'];
}

export const guelphAwardCatalog = {
  school, schoolDirectory, schoolPath, path, title, portal: undergraduate, name: school, levels, graduatePortal: graduate,
  awards: catalog.awards.map(([id, number, name, level, timing, requirements, amountLabel, sourceAmount]) => {
    const [status, instructions] = consideration(requirements);
    const study = levels.get(level);
    const url = (level === 'grad' ? graduate : undergraduate) + '?id=' + number;
    return {
      id, name, number, level, url, path: '/scholarship/' + id, categoryPath: path, categoryName: title,
      sourceName: school, verified: catalog.checked, open: false, amountLabel, sourceAmount, sourceCurrency: 'CAD',
      reportedOfficialTiming: timing, timing: timing ?
        'The university lists ' + timing.replace(/\.$/, '') + '. Confirm the applicable cycle with the university.' :
        status === 'Automatic consideration' ? 'No separate application deadline is listed.' : '',
      description: `${name} is listed in the University of Guelph’s ${study.toLowerCase()} award catalog under award code ${number}.`,
      eligibility: [['Location', ['Canada', 'Ontario']], ['School', [school]], ['Education level', [study]], ['Award code', [number]]],
      method: [status, instructions],
      search: searchText(name),
    };
  }),
};
