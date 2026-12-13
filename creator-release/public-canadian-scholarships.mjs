import { provinces } from './public/reference-onboarding-data.mjs';
import { schoolAwardGroups } from './public-college-guides.mjs';
import { directorySchools, referenceCategories } from './public-scholarship-categories.mjs';

export const canadaPath = '/scholarships/canada';
const provinceHub = {
  path: canadaPath + '/provinces', name: 'Canadian scholarships by province', short: 'By province or territory',
  description: 'Find open awards tied to a Canadian province or territory through residence, study, or a required school.',
  empty: 'No open awards currently have a reviewed province or territory requirement.',
  backLabel: 'Canadian scholarships',
};
const schoolHub = {
  path: canadaPath + '/schools', name: 'Scholarships by Canadian school', short: 'By Canadian school',
  description: 'Find open Canadian scholarships that require admission to or enrolment at a specific college or university.',
  empty: 'No open awards currently name a Canadian school in their requirements.',
  backLabel: 'Canadian scholarships',
};
const provincialTools = {
  AB: { path: '/tools/alberta-student-aid-calculator', short: 'Estimate Alberta Student Aid' },
  BC: { path: '/tools/studentaid-bc-calculator', short: 'Estimate StudentAid BC' },
  ON: { path: '/tools/osap-calculator', short: 'Estimate Ontario OSAP' },
};
const canadianBackground = new Map([
  ['women', 'women'], ['indigenous-students', 'indigenous'], ['first-generation', 'background/first-generation'],
  ['black-students', 'background/black-students'], ['students-with-disabilities', 'background/students-with-disabilities'],
]);
const canadaCategory = { path: canadaPath, name: 'Canadian scholarships', short: 'All Canadian scholarships' };
const isCanadian = award => award.country === 'Canada' ||
  (Array.isArray(award.countries) && award.countries.includes('Canada'));

function provinceGroups(awards) {
  return Object.entries(provinces).sort(([a], [b]) => a.localeCompare(b)).flatMap(([name, code]) => {
    const eligible = awards.filter(award => award.requiredSchool?.province === code ||
      (Array.isArray(award.verifiedProvinces) && award.verifiedProvinces.includes(code)));
    const path = provinceHub.path + '/' + name.toLowerCase().replaceAll(' ', '-');
    if (!eligible.length && !referenceCategories.has(path)) return [];
    return [{
      path, name: name + ' scholarships', short: name,
      description: 'Browse open awards tied to ' + name + ' through a published residence, study, or school requirement.',
      related: [schoolHub, ...(provincialTools[code] ? [provincialTools[code]] : [])], awards: eligible,
    }];
  });
}

export function canadianScholarshipGroups(open, fields, backgrounds, permitted) {
  const awards = open.filter(isCanadian);
  const selected = new Set(awards);
  const build = (groups, pathFor, nameFor) => groups.flatMap(group => {
    const path = pathFor(group.path.split('/').at(-1));
    const matching = path ? group.awards.filter(award => selected.has(award)) : [];
    if (!matching.length) return [];
    return [{
      path: canadaPath + '/' + path, name: nameFor(group), short: group.short, description: group.description,
      awards: matching, related: [canadaCategory],
    }];
  });
  const fieldSlugs = { 'english-majors': 'english', journalism: 'communication-journalism',
    'criminal-justice': 'criminal-justice-protective', 'visual-performing-arts': 'fine-arts', 'aviation-transportation': 'transportation' };
  const fieldGroups = build(fields, slug => fieldSlugs[slug] ?? slug, group => group.name + ' in Canada');
  const backgroundGroups = build(backgrounds, slug => canadianBackground.get(slug),
    group => group.name.endsWith(' in Canada') ? group.name : group.name + ' in Canada');
  const graduate = awards.filter(award => award.education.includes('Graduate'));
  const education = graduate.length ? [{
    path: canadaPath + '/graduate', name: 'Graduate scholarships in Canada', short: 'Graduate study',
    description: 'Browse open Canadian awards that include eligible master’s or doctoral study.',
    awards: graduate, related: [canadaCategory],
  }] : [];
  const campusAwards = awards.filter(award =>
    award.requiredSchool?.country === 'CA' || (!award.requiredSchool?.country && award.country === 'Canada'));
  const schools = directorySchools(schoolHub.path, schoolAwardGroups(campusAwards, schoolHub.path),
    schoolAwardGroups(campusAwards, schoolHub.path, 1), permitted);
  const regions = provinceGroups(awards);
  for (const school of schools) {
    school.description = 'Browse open awards for ' + school.short + ' students and applicants. Check each sponsor’s program and enrolment rules.';
    school.related = [provinceHub, ...(school.planning ?? []).map(([path, short]) => ({ path, short })),
      ...regions.filter(region => school.awards.some(award => region.awards.includes(award)))];
  }
  return {
    hubs: [[provinceHub, regions], [schoolHub, schools]],
    subgroups: [...fieldGroups, ...backgroundGroups, ...education],
    sections: [['By field of study', fieldGroups], ['By background', backgroundGroups], ['By level', education],
      ['By location and school', [provinceHub, schoolHub]]],
  };
}
