import { levels, normalizePlannedSchools, normalizeStudyFields, scholarshipSearch } from './catalog.mjs';
import { provinces } from './reference-onboarding-data.mjs';
import { awardCriteriaMatches, dashboardEligibility, deadlineState, matchEvidence, matchLabel } from './scholarship-decisions.mjs';
import { downloadCSV, validDate } from './student-records.mjs';
import { countiesIn } from './us-counties.mjs';
import { lateConsiderationAvailable } from './deadline-calendar.mjs';

export const shortlistPath = '/scholarships/shortlist';
const shortlistLimit = 3;
const publicAwardId = /^[a-z0-9][a-z0-9_-]{0,150}(?![\s\S])/;
export function shortlistIds(params) {
  const entries = [...params];
  if (!entries.length || entries.length > shortlistLimit ||
    entries.some(([name, id]) => name !== 'award' || !publicAwardId.test(id))) return [];
  return [...new Set(entries.map(([, id]) => id))];
}

function publicShortlistCandidate(award) {
  return typeof award.id === 'string' && publicAwardId.test(award.id) &&
    typeof award.sourceVerifiedAt === 'string' &&
    Boolean(sponsorLink(award.sourceUrl) && validDate(award.sourceVerifiedAt.slice(0, 10)) &&
      validDate(award.deadline) && award.description);
}

const examples = {
  'nevada-senior': { country: 'United States', residenceState: 'NV', level: 'High school', schoolYear: 'High school senior', query: 'Nevada' },
  'military-family': { country: 'United States', level: 'High school', schoolYear: 'High school senior', gpa: '3.20',
    military: 'Yes', familyAgi: '85000', criteria: ['military'] },
  'essay-choice': { country: 'United States', level: 'High school', essayPreference: 'essay-contest' },
};
const counselorDetailRules = new Set(['State of residence', 'County eligibility', 'Province of study', 'School',
  'Planned school', 'Field of study', 'High school graduation year']);

const schoolYears = ['High school freshman', 'High school sophomore', 'High school junior', 'High school senior'];
const practiceRosterColumns = ['scenario', 'state', 'grade', 'focus'];
const practiceRosterRows = [
  practiceRosterColumns,
  ['demo-01', 'NV', '12', 'local'],
  ['demo-02', 'NV', '11', 'essay'],
  ['demo-03', 'NV', '12', 'no-essay'],
];
const rosterFocus = new Map([
  ['all', {}], ['local', { criteria: ['local'] }],
  ['essay', { essayPreference: 'essay-contest' }], ['no-essay', { essayPreference: 'no-essay' }],
]);
const maxRosterBytes = 4096;

export function parsePracticeRoster(text, stateCodes) {
  if (text.length > maxRosterBytes) throw new Error('Choose a practice CSV under 4 KB.');
  const [header = [], ...rows] = text.trim().split(/\r\n?|\n/).filter(line => line.trim()).map(line =>
    line.split(',').map(cell => cell.trim().replace(/^"([^"\r\n]*)"$/, '$1')));
  if (header.length !== practiceRosterColumns.length || header.some((name, i) => name !== practiceRosterColumns[i])) {
    throw new Error('Use the sample columns only: scenario, state, grade, and focus.');
  }
  if (!rows.length || rows.length > 10) throw new Error('Include 1 to 10 fictional scenarios.');

  const seen = new Set();
  return rows.map(([id, state, grade, focus, ...extra], index) => {
    if (extra.length || !/^demo-(0[1-9]|[1-9]\d)$/.test(id) || seen.has(id) || !stateCodes.has(state) ||
        !/^(9|10|11|12)$/.test(grade) || !rosterFocus.has(focus)) {
      throw new Error(`Scenario ${index + 1} has an invalid or repeated value. Check it against the sample CSV.`);
    }
    seen.add(id);
    return { id, scenario: { country: 'United States', residenceState: state, level: 'High school',
      schoolYear: schoolYears[Number(grade) - 9], ...rosterFocus.get(focus) } };
  });
}

function scenarioAgi(scenario) {
  if (scenario.country !== 'United States' || !String(scenario.familyAgi ?? '').trim()) return null;
  const value = Number(scenario.familyAgi);
  return Number.isFinite(value) ? value : null;
}

export function counselorSearch(catalog, scenario, now = new Date()) {
  const us = scenario.country === 'United States';
  const profile = { country: scenario.country, level: scenario.level, gpa: scenario.gpa ?? '', school: scenario.school ?? '',
    residenceState: us ? scenario.residenceState : '', residenceCounty: us ? scenario.residenceCounty : '',
    studyState: us ? scenario.studyState : '', studyCounty: us ? scenario.studyCounty : '', studyProvince: scenario.studyProvince,
    plannedSchools: normalizePlannedSchools([scenario.plannedSchool]), fields: normalizeStudyFields(String(scenario.fields ?? '').split(/\r?\n/)) };
  const facts = { financial_need: scenario.need, first_generation: scenario.firstGeneration, military_connection: scenario.military,
    year_in_school: scenario.level === 'High school' ? scenario.schoolYear : undefined,
    graduation_year: scenario.level === 'High school' ? scenario.graduationYear : undefined };
  const agi = scenarioAgi(scenario);
  const includes = scholarshipSearch(scenario.query || '');
  return catalog.flatMap(award => {
    if (!award.sourceUrl || award.creatorSample || deadlineState(award, now) === 'closed' ||
        !includes(award) || !awardCriteriaMatches(award, scenario.criteria)) return [];
    const match = dashboardEligibility(award, profile, facts);
    const evidence = matchEvidence(match);
    if (evidence.conflicts.length) return [];
    const reviewed = award.counselorIncome;
    const incomeUrl = sponsorLink(reviewed?.url);
    const hasMaximum = Boolean(incomeUrl) && Number.isSafeInteger(reviewed?.maximum) && reviewed.maximum >= 0;
    if (hasMaximum && agi !== null && agi > reviewed.maximum) return [];
    const income = reviewed ? { text: reviewed.text, url: incomeUrl, checked: hasMaximum && agi !== null }
      : agi !== null && awardCriteriaMatches(award, ['need'])
        ? { text: 'Check how the sponsor evaluates income.', url: '', checked: false } : null;
    return [{ award, match, evidence, income, late: lateConsiderationAvailable(award, now) }];
  }).sort((a, b) => Number(a.late) - Number(b.late) || a.evidence.unresolved.length - b.evidence.unresolved.length ||
    (a.award.deadline || '9999').localeCompare(b.award.deadline || '9999'));
}

function sponsorLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

const yesNo = label => `<label>${label}<select name="${{
  'Financial need': 'need', 'First-generation student': 'firstGeneration', 'Military family': 'military',
}[label]}"><option value="">Unknown</option><option>Yes</option><option>No</option></select></label>`;

export function mountCounselorSearch(root, catalog, { escape, states, awardAmount }) {
  const options = values => values.map(value => `<option>${escape(value)}</option>`).join('');
  const regionOptions = locations => `<option value="">Any or unknown</option>` + Object.entries(locations)
    .map(([name, code]) => `<option value="${escape(code)}">${escape(name)}</option>`).join('');
  root.innerHTML = `<form class="panel counselorScenario" autocomplete="off" aria-labelledby="counselor-scenario-title">
    <h2 id="counselor-scenario-title">Student scenario</h2>
    <p>Use hypothetical answers in a conversation with a family. The answers stay on this page.</p>
    <div class="counselorExamples" aria-label="Example scenarios">
      <button class="button outline" type="button" data-scenario="nevada-senior">Nevada senior</button>
      <button class="button outline" type="button" data-scenario="military-family">Military family</button>
      <button class="button outline" type="button" data-scenario="essay-choice">Essay options</button>
    </div>
    <details class="counselorDetails counselorRoster">
      <summary>Practice with a fictional roster</summary>
      <p id="counselor-roster-help">Try the sample or edit its CSV using fictional scenarios only. The file stays in this tab.</p>
      <div class="counselorExamples">
        <button type="button" class="button outline" data-roster-sample>Load sample roster</button>
        <button type="button" class="button outline" data-roster-download>Download sample CSV</button>
      </div>
      <label class="counselorRosterField">Choose a practice CSV
        <input type="file" accept=".csv,text/csv" aria-describedby="counselor-roster-help" data-roster-file>
      </label>
      <div data-roster-controls hidden>
        <label class="counselorRosterField">Load a scenario<select data-roster-select></select></label>
        <button type="button" class="button outline" data-roster-clear>Clear practice roster</button>
      </div>
      <p data-roster-status role="status"></p>
    </details>
    <div class="formGrid">
      <label>Country<select name="country"><option>United States</option><option>Canada</option></select></label>
      <label data-us-location>State of residence<select name="residenceState">${regionOptions(states)}</select></label>
      <label>Education level<select name="level"><option value="">Any or unknown</option>${options(levels)}</select></label>
      <label>High school year (optional)<select name="schoolYear"><option value="">Any or unknown</option>
        ${options(schoolYears)}</select></label>
      <label>GPA on a 4-point scale<input name="gpa" type="number" min="0" max="4" step="0.01" inputmode="decimal"></label>
      <label>Family adjusted gross income (optional, USD)<input name="familyAgi" type="number" step="0.01" inputmode="decimal" aria-describedby="counselor-income-help">
        <small id="counselor-income-help">Use the income figure the sponsor requests.</small></label>
      <label>Current school (optional)<input name="school" maxlength="120" placeholder="School name"></label>
      <label>Search scholarships<input name="query" type="search" maxlength="120" placeholder="Award, subject or place"></label>
      <label>Essay preference<select name="essayPreference"><option value="">Any</option>
        <option value="essay-contest">Essay contests</option><option value="no-essay">No essay required</option></select></label>
      ${['Financial need', 'First-generation student', 'Military family'].map(yesNo).join('')}
    </div>
    <details class="counselorDetails">
      <summary>School and local eligibility</summary>
      <div class="formGrid">
        <label data-us-location>County of residence (optional)<select name="residenceCounty" disabled><option value="">Choose a state of residence first</option></select></label>
        <label data-us-location>State of current school (optional)<select name="studyState">${regionOptions(states)}</select></label>
        <label data-us-location>County of current school (optional)<select name="studyCounty" disabled><option value="">Choose a school state first</option></select></label>
        <label data-ca-location hidden>Province or territory of school (optional)<select name="studyProvince" disabled>${regionOptions(provinces)}</select></label>
        <label>College the student is considering (optional)<input name="plannedSchool" maxlength="150" placeholder="College name"></label>
        <label>Fields of study (optional)<textarea name="fields" rows="2" maxlength="250" placeholder="One field per line"></textarea></label>
        <label data-high-school hidden>High school graduation year (optional)<input name="graduationYear" disabled inputmode="numeric" pattern="(?:19|20)[0-9]{2}" maxlength="4" placeholder="2027"></label>
      </div>
    </details>
    <div class="counselorCriteria">
      <label><input type="checkbox" name="criteria" value="local"> Local residency</label>
      <label><input type="checkbox" name="criteria" value="need"> Need-based awards</label>
      <label><input type="checkbox" name="criteria" value="military"> Military-family awards</label>
    </div>
    <div class="buttonRow counselorActions"><button class="button primary" type="submit">Find scholarships</button>
      <button class="button outline" type="reset">Reset scenario</button>
      <button class="button outline" type="button" data-counselor-export disabled>Download all results (CSV)</button></div>
    </form>
    <section class="panel counselorShortlist" aria-labelledby="counselor-shortlist-title" hidden>
      <h2 id="counselor-shortlist-title" tabindex="-1">Family shortlist</h2>
      <p>Choose up to three scholarships. The shared page shows public listings and sponsor rules.</p>
      <p data-shortlist-count role="status"></p>
      <ul data-shortlist-items></ul>
      <div class="counselorExamples">
        <button type="button" class="button primary" data-copy-shortlist disabled>Copy link</button>
        <a class="button outline" data-open-shortlist target="_blank" rel="noopener noreferrer" hidden>Preview family page</a>
      </div>
      <label data-shortlist-link hidden>Share link<input type="url" readonly></label>
      <p data-share-status role="status"></p>
    </section>
    <p data-counselor-count role="status"></p><div class="results" data-counselor-results></div>`;
  const form = root.querySelector('form');
  const exportButton = root.querySelector('[data-counselor-export]');
  const count = root.querySelector('[data-counselor-count]');
  const rows = root.querySelector('[data-counselor-results]');
  const shortlist = root.querySelector('.counselorShortlist');
  const shortItems = shortlist.querySelector('[data-shortlist-items]');
  const shortCount = shortlist.querySelector('[data-shortlist-count]');
  const shortTitle = shortlist.querySelector('h2');
  const linkField = shortlist.querySelector('[data-shortlist-link]');
  const linkInput = linkField.querySelector('input');
  const shareStatus = shortlist.querySelector('[data-share-status]');
  const copy = shortlist.querySelector('[data-copy-shortlist]');
  const preview = shortlist.querySelector('[data-open-shortlist]');
  const { country, residenceState, residenceCounty, studyState, studyCounty, studyProvince, level, graduationYear } = form.elements;
  const roster = root.querySelector('.counselorRoster');
  const rosterFile = roster.querySelector('[data-roster-file]');
  const rosterControls = roster.querySelector('[data-roster-controls]');
  const rosterSelect = roster.querySelector('[data-roster-select]');
  const rosterStatus = roster.querySelector('[data-roster-status]');
  const stateCodes = new Set(Object.values(states));
  const selected = new Map();
  let rosterEntries = [];
  let rosterRevision = 0;
  let results = [];
  let limit = 12;
  let shareLink = '';
  let compareIncome = false;

  function updateOptionalFields() {
    const us = country.value === 'United States';
    for (const label of form.querySelectorAll('[data-us-location]')) label.hidden = !us;
    studyProvince.closest('label').hidden = studyProvince.disabled = us;
    residenceState.disabled = studyState.disabled = !us;
    for (const [state, county, hint] of [[residenceState, residenceCounty, 'Choose a state of residence first'],
      [studyState, studyCounty, 'Choose a school state first']]) {
      const previous = county.value;
      const choices = countiesIn(state.value);
      county.replaceChildren(new Option(state.value ? 'Any or unknown' : hint, ''),
        ...choices.map(([code, name]) => new Option(name, code)));
      if (choices.some(([code]) => code === previous)) county.value = previous;
      county.disabled = !us || !choices.length;
    }
    graduationYear.closest('label').hidden = graduationYear.disabled = level.value !== 'High school';
  }

  for (const input of [country, residenceState, studyState, level]) input.addEventListener('change', updateOptionalFields);
  graduationYear.addEventListener('invalid', () => { graduationYear.closest('details').open = true; });

  function renderShortlist() {
    shortlist.hidden = !results.length && !selected.size;
    shortCount.textContent = `${selected.size} of ${shortlistLimit} selected`;
    shortItems.innerHTML = [...selected.values()].map(award =>
      `<li><span>${escape(award.name)}</span><button type="button" class="textLink" data-remove-shortlist="${escape(award.id)}"
        aria-label="Remove ${escape(award.name)} from shortlist">Remove</button></li>`).join('');
    for (const button of rows.querySelectorAll('[data-pick-shortlist]')) {
      const picked = selected.has(button.dataset.pickShortlist);
      button.disabled = !picked && selected.size >= shortlistLimit;
      button.setAttribute('aria-pressed', String(picked));
      button.textContent = picked ? 'Added to shortlist' : 'Add to shortlist';
    }
    const target = new URL(shortlistPath, location.origin);
    for (const id of selected.keys()) target.searchParams.append('award', id);
    const nextLink = selected.size ? target.href : '';
    if (nextLink !== shareLink) shareStatus.textContent = '';
    shareLink = nextLink;
    copy.disabled = !shareLink;
    preview.hidden = linkField.hidden = !shareLink;
    if (shareLink) preview.href = shareLink;
    else preview.removeAttribute('href');
    linkInput.value = shareLink;
  }

  function render() {
    const checkedIncome = compareIncome ? results.filter(result => result.income?.checked).length : 0;
    const reviewIncome = compareIncome ? results.filter(result => result.income && !result.income.checked).length : 0;
    count.textContent = `${results.length.toLocaleString()} opportunities without a known conflict` +
      (compareIncome ? ` · ${checkedIncome.toLocaleString()} within a reviewed income limit · ${reviewIncome.toLocaleString()} need income review` : '');
    exportButton.disabled = !results.length;
    rows.innerHTML = results.slice(0, limit).map(({ award, evidence, match, income, late }) => {
      const url = sponsorLink(award.rulesUrl || award.sourceUrl);
      const amount = awardAmount(award);
      const checked = evidence.reasons.filter(reason => counselorDetailRules.has(reason.label)).map(reason => reason.value);
      return `<article class="awardCard"><div class="cardTitle"><h3>${escape(award.name)}</h3>
        ${amount && amount !== 'See sponsor' ? `<strong>${amount}</strong>` : ''}</div>
        <div class="awardDecisionFacts"><span>${matchLabel(match).text}</span>${award.deadline ? `<span>${escape(late ? 'Priority deadline passed' : award.deadlineLabel || 'Deadline')} ${escape(award.deadline)}</span>` : ''}
        ${late ? '<small>Late consideration depends on available funding.</small>' : ''}
        ${checked.length ? `<small class="awardRequirementCheck"><strong>Checked criteria</strong> ${escape(checked.join(' · '))}</small>` : ''}
        ${evidence.unresolved.length ? `<small>Check ${escape(evidence.unresolved.join(', '))}</small>` : ''}
        ${income ? `<small>${income.checked ? 'Within reviewed income limit. ' : ''}${escape(income.text)}
          ${income.url ? `<a href="${escape(income.url)}" rel="noopener noreferrer" target="_blank">Income rules</a>` : ''}</small>` : ''}
        ${url ? `<a href="${escape(url)}" rel="noopener noreferrer" target="_blank">Official rules</a>` : ''}</div>
        ${publicShortlistCandidate(award) ? `<button type="button" class="button outline counselorSelect"
          data-pick-shortlist="${escape(award.id)}" aria-label="Add or remove ${escape(award.name)} from shortlist">Add to shortlist</button>` : ''}</article>`;
    }).join('') + (results.length > limit ? '<button type="button" class="button outline" data-more-counselor>Show more</button>' : '');
    renderShortlist();
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const criteria = values.getAll('criteria');
    if (values.get('essayPreference')) criteria.push(values.get('essayPreference'));
    const scenario = { ...Object.fromEntries(values), criteria };
    compareIncome = scenarioAgi(scenario) !== null;
    results = counselorSearch(catalog, scenario);
    const stillPossible = new Set(counselorSearch([...selected.values()], { ...scenario, query: '', criteria: [] })
      .map(({ award }) => award.id));
    for (const id of selected.keys()) {
      if (!stillPossible.has(id)) selected.delete(id);
    }
    limit = 12;
    render();
  });
  form.addEventListener('reset', () => {
    results = [];
    compareIncome = false;
    selected.clear();
    count.textContent = '';
    rows.replaceChildren();
    exportButton.disabled = true;
    if (rosterEntries.length) rosterStatus.textContent = 'Choose a scenario to run its search.';
    renderShortlist();
    queueMicrotask(updateOptionalFields);
  });
  function useScenario(example) {
    form.reset();
    for (const [field, value] of Object.entries(example)) {
      if (field !== 'criteria') form.elements.namedItem(field).value = value;
    }
    updateOptionalFields();
    for (const choice of form.querySelectorAll('input[name="criteria"]')) choice.checked = example.criteria?.includes(choice.value) ?? false;
    form.requestSubmit();
  }

  form.addEventListener('click', event => {
    const button = event.target.closest('[data-scenario]');
    const example = examples[button?.dataset.scenario];
    if (example) useScenario(example);
  });

  function showRoster(text) {
    try {
      rosterEntries = parsePracticeRoster(text, stateCodes);
    } catch (error) {
      rosterStatus.textContent = error.message;
      return;
    }
    form.reset();
    rosterSelect.replaceChildren(new Option('Choose a scenario', ''), ...rosterEntries.map(({ id }) => new Option(id, id)));
    rosterControls.hidden = false;
    rosterStatus.textContent = `${rosterEntries.length} ${rosterEntries.length === 1 ? 'scenario' : 'scenarios'} ready.`;
    rosterSelect.focus();
  }

  roster.querySelector('[data-roster-sample]').addEventListener('click', () => {
    rosterRevision++;
    showRoster(practiceRosterRows.map(row => row.join(',')).join('\n'));
  });
  roster.querySelector('[data-roster-download]').addEventListener('click', () => downloadCSV('fictional-counselor-roster.csv', practiceRosterRows));
  rosterFile.addEventListener('change', async () => {
    const file = rosterFile.files[0];
    rosterFile.value = '';
    if (!file) return;
    const revision = ++rosterRevision;
    if (!/\.csv$/i.test(file.name) || file.size > maxRosterBytes) {
      rosterStatus.textContent = 'Choose a practice CSV under 4 KB.';
      return;
    }
    try {
      const text = await file.text();
      if (revision === rosterRevision) showRoster(text);
    } catch {
      if (revision === rosterRevision) rosterStatus.textContent = 'The file could not be read. Try selecting it again.';
    }
  });
  rosterSelect.addEventListener('change', () => {
    const entry = rosterEntries.find(({ id }) => id === rosterSelect.value);
    if (!entry) {
      form.reset();
      rosterStatus.textContent = 'Choose a scenario to run its search.';
      return;
    }
    useScenario(entry.scenario);
    rosterSelect.value = entry.id;
    rosterStatus.textContent = `${entry.id} loaded. Scholarship results are below the form.`;
  });
  roster.querySelector('[data-roster-clear]').addEventListener('click', () => {
    rosterRevision++;
    form.reset();
    rosterEntries = [];
    rosterSelect.replaceChildren();
    rosterControls.hidden = true;
    rosterStatus.textContent = 'Practice roster cleared.';
    roster.querySelector('[data-roster-sample]').focus();
  });
  rows.addEventListener('click', event => {
    const pick = event.target.closest('[data-pick-shortlist]');
    if (pick) {
      const id = pick.dataset.pickShortlist;
      const award = results.find(entry => entry.award.id === id)?.award;
      if (!selected.delete(id) && selected.size < shortlistLimit && award && publicShortlistCandidate(award)) selected.set(id, award);
      renderShortlist();
      return;
    }
    if (event.target.closest('[data-more-counselor]')) {
      const previous = limit;
      limit += 12;
      render();
      const next = rows.children[previous];
      if (next) {
        next.tabIndex = -1;
        next.focus();
      }
    }
  });
  shortItems.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-shortlist]');
    if (!button || !selected.delete(button.dataset.removeShortlist)) return;
    renderShortlist();
    (shortItems.querySelector('button') ?? shortTitle).focus();
  });
  linkInput.addEventListener('focus', () => linkInput.select());
  copy.addEventListener('click', async () => {
    if (!shareLink) return;
    const copying = shareLink;
    try {
      await navigator.clipboard.writeText(copying);
      if (shareLink === copying) shareStatus.textContent = 'Shortlist link copied.';
    } catch {
      linkInput.focus();
      shareStatus.textContent = 'Copy the selected link to share it.';
    }
  });
  exportButton.addEventListener('click', () => downloadCSV('scholarship-shortlist.csv', [
    ['Scholarship', 'Listed amount', 'Deadline', 'Requirements to check', 'Sponsor income rule', 'Official rules'],
    ...results.map(({ award, evidence, income }) => [
      award.name, award.amountLabel || award.amount || '', award.deadline, evidence.unresolved.join(', '), income?.text ?? '',
      sponsorLink(award.rulesUrl || award.sourceUrl),
    ]),
  ]));
}
