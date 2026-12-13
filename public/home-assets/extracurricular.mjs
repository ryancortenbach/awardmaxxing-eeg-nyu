import { dropdown } from '../reference-academic.mjs';
import { activityTier, leadership, recognition, tierNames } from '../application-prep.mjs';

const maxActivities = 10;
const roles = Object.keys(leadership);
const reaches = Object.keys(recognition);
const tierColors = [
  'bg-green-tint text-green',
  'bg-accent/10 text-accent',
  'bg-warning-badge-surface text-warning-badge-foreground',
  'bg-surface text-muted',
];
const tierMeanings = [
  'National-level distinction. Activities like this are rare and carry an application on their own.',
  'State-level recognition or major leadership. Strong enough to anchor your activities list.',
  'Real leadership or depth at the school level. Most strong applications are built on a few of these.',
  "Membership without distinction yet. Fine as a supporting activity, but it won't stand out on its own.",
];
const recognitionAdvice = {
  'School level': 'Reach moves tiers fastest. Enter regional or state competitions, showcases, or programs in this activity.',
  'Local / regional': 'You have momentum beyond school. State-level recognition is what pushes an activity into Tier 2.',
  'State / provincial': 'You’re one step from the top tier. Look for national competitions, awards, or publications in this space.',
};
const listAdvice = [
  ['You have a spike', 'A Tier 1 activity plus a supporting cast is the strongest shape a list can have. Build the rest of your application around that story instead of adding more activities.'],
  ['Strong anchor, keep pushing', 'Your Tier 2 activity can anchor the list. One step up in reach or leadership there matters more than improving anything else.'],
  ['Good base. Now go deeper, not wider.', 'Several solid activities beat none, but readers reward depth. Pick the one or two you care most about and chase leadership and recognition beyond your school in those.'],
];

function node(tag, classes, content) {
  const element = document.createElement(tag);
  element.className = classes;
  if (content !== undefined) element.textContent = content;
  return element;
}

function positiveDecimal(field) {
  const value = field.value.trim();
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
}

function activityAdvice(tier, hours, years, role, reach) {
  if (tier === 1) return ['Protect this one. Keep the story specific. Describe what you did, what changed because of you, and the numbers to prove it.'];
  const tips = [];
  if (reach !== reaches[2] || tier === 2) {
    const tip = recognitionAdvice[reach];
    if (tip) tips.push(tip);
  }
  if (role === roles[0]) tips.push('Go for a named role next cycle, such as officer, section leader, or organizer. Leadership is the cheapest tier upgrade.');
  if (hours * years < 20) tips.push('Depth counts. Readers value 4 years of one commitment over 1 year of four. Stick with it and log the hours.');
  return tips.slice(0, 2);
}

function bind(workspace) {
  const group = workspace.querySelector('[data-impact-rows]');
  const add = group.querySelector('[data-impact-add]');
  const summary = workspace.querySelector('[data-impact-summary]');
  const matches = workspace.querySelector('[data-impact-matches]');
  const empty = summary.firstElementChild;
  const arrow = workspace.querySelector('[data-impact-arrow]');
  const template = group.firstElementChild.cloneNode(true);
  const rows = [];
  let displayedCounts;

  function renderActivity(row, index) {
    const { name, hours, years, role, reach, remove, badge, result } = row;
    const defaultName = 'Activity ' + (index + 1);
    const activity = name.value.trim() || defaultName;
    name.setAttribute('aria-label', defaultName + ' name');
    name.placeholder = defaultName + ' (e.g. debate team, part-time job)';
    hours.setAttribute('aria-label', activity + ' hours per week');
    years.setAttribute('aria-label', activity + ' years');
    remove.setAttribute('aria-label', name.value.trim() ? 'Remove ' + activity : 'Remove activity ' + (index + 1));
    remove.disabled = rows.length <= 1;
    const weekly = positiveDecimal(hours);
    const duration = positiveDecimal(years);
    const valid = Number.isFinite(weekly) && Number.isFinite(duration) && weekly > 0 && duration > 0;
    badge.className = 'hidden';
    result.hidden = !valid;
    if (!valid) {
      result.replaceChildren();
      return null;
    }
    const { tier } = activityTier(weekly, duration, role.value, reach.value);
    badge.className = 'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-meta font-extrabold ' + tierColors[tier - 1];
    badge.textContent = 'Tier ' + tier;
    result.replaceChildren(
      node('div', 'text-control font-extrabold text-ink', 'Tier ' + tier + ' · ' + tierNames[tier - 1]),
      node('p', 'mt-1 text-meta font-semibold leading-[1.55] text-muted', tierMeanings[tier - 1]),
    );
    const suggestions = activityAdvice(tier, weekly, duration, role.value, reach.value);
    if (suggestions.length) {
      const list = node('ul', 'mt-2 space-y-1.5');
      for (const tip of suggestions) {
        const bullet = node('li', 'flex items-start gap-2 text-meta font-semibold leading-[1.55] text-muted');
        bullet.append(arrow.content.cloneNode(true), document.createTextNode(tip));
        list.append(bullet);
      }
      result.append(list);
    }
    return tier;
  }

  function render() {
    const counts = [0, 0, 0, 0];
    let complete = 0;
    for (const [index, row] of rows.entries()) {
      const tier = renderActivity(row, index);
      if (tier) {
        counts[tier - 1] += 1;
        complete += 1;
      }
    }
    add.hidden = rows.length >= maxActivities;
    matches.hidden = complete === 0;
    const currentCounts = counts.join();
    if (displayedCounts === currentCounts) return;
    displayedCounts = currentCounts;
    if (!complete) {
      summary.replaceChildren(empty);
      return;
    }
    const totals = node('dl', 'mt-3.5 space-y-2');
    for (const [index, count] of counts.entries()) {
      const item = node('div', 'flex items-center justify-between');
      item.append(
        node('dt', 'rounded-full px-2.5 py-1 text-meta font-extrabold ' + tierColors[index], 'Tier ' + (index + 1)),
        node('dd', 'text-control font-extrabold text-ink tabular-nums', String(count)),
      );
      totals.append(item);
    }
    summary.replaceChildren(totals);
    if (complete >= 2) {
      const [heading, description] = listAdvice[counts[0] ? 0 : counts[1] ? 1 : 2];
      const advice = node('div', 'mt-4 border-t border-border pt-3.5');
      advice.append(
        node('div', 'text-control font-extrabold text-ink', heading),
        node('p', 'mt-1 text-meta font-semibold leading-[1.55] text-muted', description),
      );
      summary.append(advice);
    }
  }

  function addRow(element) {
    const row = {
      name: element.querySelector('[data-impact-name]'),
      hours: element.querySelector('[data-impact-hours]'),
      years: element.querySelector('[data-impact-years]'),
      role: dropdown(element.querySelector('[data-impact-menu="role"]'), roles, render),
      reach: dropdown(element.querySelector('[data-impact-menu="reach"]'), reaches, render),
      remove: element.querySelector('[data-impact-remove]'),
      badge: element.querySelector('[data-impact-badge]'),
      result: element.querySelector('[data-impact-result]'),
    };
    rows.push(row);
    row.remove.addEventListener('click', () => {
      if (rows.length <= 1) return;
      const index = rows.indexOf(row);
      rows.splice(index, 1);
      element.remove();
      render();
      (rows[index] ?? rows.at(-1)).name.focus({ preventScroll: true });
    });
    element.addEventListener('input', render);
  }

  group.querySelectorAll('[data-impact-activity]').forEach(addRow);
  add.addEventListener('click', () => {
    if (rows.length >= maxActivities) return;
    const element = template.cloneNode(true);
    add.before(element);
    addRow(element);
    render();
    if (add.hidden) rows.at(-1).name.focus({ preventScroll: true });
  });
  render();
}

const workspace = document.querySelector('[data-impact-workspace]');
if (workspace) bind(workspace);
