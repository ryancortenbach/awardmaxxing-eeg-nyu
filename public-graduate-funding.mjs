export const graduateFundingPath = '/scholarships/graduate-funding';
export const graduateFundingTitle = 'Graduate funding';
export const graduateFundingDescription = 'Find master’s and doctoral fellowships, assistantships, scholarships, and tuition support. Confirm each program’s admission requirements and application deadline.';

const degrees = Object.freeze({ masters: 'Master’s', doctoral: 'Doctoral' });
const funding = Object.freeze({ fellowship: 'Fellowship', assistantship: 'Assistantship', scholarship: 'Scholarship', tuition: 'Tuition support' });
const labels = (known, choices) => choices.filter(value => Object.hasOwn(known, value)).map(value => known[value]);

export function graduateFundingContent(open, params, { escape, awardAmount, timing }) {
  const degree = params.get('degree');
  const type = params.get('funding');
  const selectedDegree = Object.hasOwn(degrees, degree) ? degree : '';
  const selectedType = Object.hasOwn(funding, type) ? type : '';
  const awards = open.filter(award => {
    const detail = award.graduateFunding;
    return Array.isArray(detail?.degrees) && Array.isArray(detail.types) &&
      (!selectedDegree || detail.degrees.includes(selectedDegree)) &&
      (!selectedType || detail.types.includes(selectedType));
  }).sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));
  const options = (values, selected) => Object.entries(values).map(([value, label]) =>
    `<option value="${value}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`).join('');
  const cards = awards.map(award => {
    const detail = award.graduateFunding;
    const keywords = [...labels(degrees, detail.degrees), ...labels(funding, detail.types)];
    return `<li class="directory-card"><h3><a href="${escape(award.path)}">${escape(award.name)}</a></h3>
      <p class="graduate-labels">${escape(keywords.join(' · '))}</p>
      <p>${escape(awardAmount(award))}${award.amountCadence ? ' · ' + escape(award.amountCadence) : ''}</p>
      <p>${escape(award.deadlineLabel || 'Deadline')} · <time datetime="${escape(award.deadline)}">${escape(timing(award))}</time></p>
      <p>${escape(detail.admission)}</p>
      ${detail.support ? `<p>${escape(detail.support)}</p>` : ''}
      <a class="graduate-source" href="${escape(award.url)}" rel="noreferrer"
        aria-label="Official program details for ${escape(award.name)}">Official program details</a>
    </li>`;
  }).join('');
  return `<section class="directory-graduate"><h1>${graduateFundingTitle}</h1><p>${graduateFundingDescription}</p>
    <form class="graduate-funding-filters" method="get" action="${graduateFundingPath}" aria-label="Filter graduate funding">
      <div class="graduate-filter"><label for="graduate-degree">Degree</label>
        <select id="graduate-degree" name="degree"><option value="">All degrees</option>${options(degrees, selectedDegree)}</select></div>
      <div class="graduate-filter"><label for="graduate-type">Funding type</label>
        <select id="graduate-type" name="funding"><option value="">All funding types</option>${options(funding, selectedType)}</select></div>
      <button type="submit">Filter results</button>
      ${selectedDegree || selectedType ? `<a href="${graduateFundingPath}">Clear filters</a>` : ''}
    </form>
    <h2>${awards.length} verified ${awards.length === 1 ? 'opportunity' : 'opportunities'}</h2>
    ${cards ? `<ul class="directory-grid">${cards}</ul>` : '<p>No verified listings match these filters. Try a different degree or funding type.</p>'}
  </section>`;
}
