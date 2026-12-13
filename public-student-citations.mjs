import { citationFieldsMarkup, citationStyles, citationTypes } from './public/reference-citation-data.mjs';
import { scholarshipBreadcrumb } from './public-scholarship-layout.mjs';

const apa = ['APA Style reference examples', 'https://apastyle.apa.org/style-grammar-guidelines/references/examples/'];
const mla = ['MLA Style Center works-cited guide', 'https://style.mla.org/works-cited/works-cited-a-quick-guide/'];
const chicago = ['Chicago-Style Citation Quick Guide', 'https://www.chicagomanualofstyle.org/tools_citationguide.html'];
const escape = value => value.replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);

export const citationTools = {
  'citation-generator': {
    name: 'Free Citation Generator & Citation Machine', shortName: 'All citation styles',
    description: 'Cite websites, books, journal articles, videos, and other sources, then copy or export your complete list.',
    style: 'apa', heading: 'References',
    guideTitle: 'A citation machine for websites, books, and articles',
    guide: 'Add sources such as websites, books, journal articles, reports, datasets, videos, legal cases, or AI responses. The source type determines which details the citation needs.',
    comparison: 'A citation points readers to a source. The list at the end of the paper gives enough publication detail to find it. Use Works Cited for MLA, References for APA, or Bibliography for Chicago notes and bibliography.',
    questions: [
      ['How do I generate a citation?', 'Choose a source type, enter the publication details, and add the source. Check the formatted entry before you copy or export your list.'],
      ['Is this citation generator free?', 'Yes. You can create, copy, import, and export a bibliography without an account. The saved source list lives in this browser.'],
      ['What styles can I use?', 'Choose APA 7, MLA 9, Chicago 17, Harvard, IEEE, Vancouver, AMA 11, ACS, ASA, CSE, Turabian 9, or OSCOLA.'],
      ['Can I autofill a website citation?', 'Yes. Enter the public HTTPS address in Autofill source details. Review the title, date, and author and add any details the publisher did not provide.'],
      ['Do citations sort automatically?', 'Author-based styles sort the formatted bibliography. In numbered styles, arrange your sources in the order they appear in your paper.'],
    ],
    sources: [apa, mla, chicago],
  },
  'works-cited-generator': {
    name: 'MLA Works Cited Generator', shortName: 'MLA Works Cited',
    description: 'Create an alphabetized MLA 9 Works Cited page from the sources in your paper, with hanging indents.',
    style: 'mla', heading: 'Works Cited',
    guideTitle: 'MLA Works Cited format',
    guide: 'Use a separate page titled Works Cited. MLA 9 entries are usually ordered by the first element, often the author’s surname. Keep a hanging indent when you paste into your document.',
    comparison: 'Works Cited lists the material referenced in your paper. Some assignments also ask for a bibliography with sources you consulted. Use the heading specified for your assignment.',
    questions: [
      ['How do I create an MLA Works Cited page?', 'Add the sources you actually cite, check the MLA 9 entries, and copy them to a new page with the Works Cited heading.'],
      ['What is a container in an MLA citation?', 'It is the larger work that contains your source. A journal can contain an article, and an anthology can contain a short story.'],
      ['Can I combine websites and books?', 'Yes. A Works Cited list can include books, websites, articles, videos, interviews, and any other works you cite.'],
    ],
    sources: [mla],
  },
  'reference-generator': {
    name: 'APA Reference Generator', shortName: 'APA References',
    description: 'Build an alphabetized APA 7 References page from books, websites, journal articles, reports, and other sources.',
    style: 'apa', heading: 'References',
    guideTitle: 'APA References page format',
    guide: 'Place the reference list on its own page. APA 7 entries normally start with the author and are alphabetized by surname. Indent lines after the first line of each entry.',
    comparison: 'APA uses References for the retrievable works you cite. Bibliography is a broader term that can also cover background reading. MLA uses Works Cited for its source list.',
    questions: [
      ['How do I create an APA reference list?', 'Add the retrievable works cited in your paper, review the APA 7 results, and paste them onto a page titled References.'],
      ['What goes in an APA reference entry?', 'Authors, date, title, and source details are the starting point. Journal articles often also need a volume, issue, page range, or DOI.'],
      ['How are APA references ordered?', 'The tool sorts APA entries according to the style’s rules. Entries with authors normally sort by the first author’s surname.'],
    ],
    sources: [apa],
  },
  'bibliography-generator': {
    name: 'Chicago Bibliography Generator', shortName: 'Chicago Bibliography',
    description: 'Build an alphabetized Chicago 17 bibliography from books, websites, articles, media, and other sources.',
    style: 'chicago', heading: 'Bibliography',
    guideTitle: 'Chicago bibliography format',
    guide: 'In Chicago notes and bibliography, footnotes or endnotes appear alongside an alphabetized bibliography. A bibliography entry uses different name order and punctuation from a footnote.',
    comparison: 'A bibliography can include relevant background sources if your assignment calls for them. An MLA Works Cited page or APA References page generally lists the material cited in the paper.',
    questions: [
      ['How do I create a Chicago bibliography?', 'Add each source, verify its publication details, and copy the Chicago 17 bibliography with hanging indents.'],
      ['Does the tool alphabetize Chicago entries?', 'Yes. The formatter orders the bibliography using Chicago rules. Numbered styles such as IEEE use a different ordering policy.'],
      ['Can I export the bibliography?', 'Yes. Copy the formatted entries or download a Text, BibTeX, or RIS file.'],
    ],
    sources: [chicago],
  },
};

const styleLabels = new Map(citationStyles);
const visibleStyle = style => styleLabels.get(style).split(' (')[0];
const formats = [['auto', 'Auto-detect'], ['bibtex', 'BibTeX'], ['ris', 'RIS'], ['csl-json', 'CSL-JSON']];
const comparisons = {
  'citation-generator': 'Citation, reference, or bibliography?',
  'works-cited-generator': 'Works Cited versus a bibliography',
  'reference-generator': 'Reference list versus bibliography',
  'bibliography-generator': 'Bibliography, References, or Works Cited?',
};

function relatedLinks(id) {
  return Object.entries(citationTools).filter(([route]) => route !== id).map(([route, tool]) =>
    `<a href="/tools/${route}">${tool.shortName}</a>`).join('');
}

function citationWorkspace(id, tool) {
  const locked = id !== 'citation-generator';
  return `<div class="citation-workspace" data-citation-workspace${locked ? ' data-style-locked' : ''}>
    <section class="citation-panel citation-style" aria-labelledby="bibliography-style-heading">
      <h2 id="bibliography-style-heading">Citation style</h2>
      <p class="citation-style-count" data-style-count>${tool.heading} · 0 sources</p>
      ${locked ? `<p class="citation-style-fixed">This generator always formats sources in <strong>${visibleStyle(tool.style)}</strong>.</p>` :
        `<div class="citation-style-choices" role="radiogroup" aria-label="Bibliography style">${citationStyles.map(([style, label]) =>
          `<label title="${escape(label)}"><input type="radio" name="bibliographyStyle" value="${style}"${style === tool.style ? ' checked' : ''}>
            <span>${visibleStyle(style)}</span></label>`).join('')}</div>`}
      <nav class="citation-links" aria-label="Other citation list generators">${relatedLinks(id)}</nav>
    </section>
    <div class="citation-columns">
      <form class="citation-editor" data-citation-form>
        <input type="hidden" name="style" value="${tool.style}">
        <label class="citation-source-type"><span>Source type</span><select name="sourceType">${citationTypes.map(source =>
          `<option value="${source.slug}">${source.name}</option>`).join('')}</select></label>
        <section class="citation-panel citation-autofill" aria-labelledby="bibliography-autofill-heading" data-citation-lookup>
          <div class="citation-panel-header"><div><h2 id="bibliography-autofill-heading">Autofill source details</h2>
            <p>Retrieved fields remain editable.</p></div><span class="citation-optional">Optional</span></div>
          <div class="citation-lookup tool-fields">
            <label><span data-citation-lookup-label>Source URL</span><input name="identifier" maxlength="1000" inputmode="url" placeholder="https://example.com/source"></label>
            <button class="tool-quiet" type="button" data-lookup disabled>Autofill</button>
          </div>
          <p class="citation-status" role="status" data-lookup-status></p>
        </section>
        <section class="citation-panel citation-details" aria-labelledby="bibliography-details-heading">
          <div class="citation-panel-header"><h2 id="bibliography-details-heading">Source details</h2>
            <button class="citation-tertiary" type="button" data-clear-source>Clear</button></div>
          <div class="tool-fields citation-fields" data-citation-fields>${citationFieldsMarkup(citationTypes[0])}</div>
          <div class="tool-actions"><button class="citation-primary" type="submit" data-save-source>Add source</button></div>
          <p class="citation-status" role="status" data-source-status></p>
        </section>
      </form>
      <aside class="citation-panel citation-library" aria-labelledby="source-list-heading">
        <div class="citation-panel-header"><div><h2 id="source-list-heading">Your sources</h2>
          <p data-source-order>Automatically ordered by ${visibleStyle(tool.style)}</p></div>
          <button class="citation-tertiary" type="button" data-open-import>Import</button></div>
        <p class="citation-order-note" data-order-note hidden></p>
        <p class="citation-empty" data-library-empty>Add a source to start your reference list.</p>
        <p class="citation-status" role="status" data-library-status></p>
        <ol class="citation-list" data-citation-list></ol>
        <button class="citation-tertiary citation-clear-library" type="button" data-clear-library hidden>Clear all sources</button>
      </aside>
    </div>
    <section class="citation-panel citation-output" aria-labelledby="bibliography-output-heading">
      <div class="citation-panel-header"><h2 id="bibliography-output-heading" data-output-heading>${tool.heading}</h2>
        <div class="citation-export" data-citation-export hidden>
          <button class="citation-primary" type="button" data-copy>Copy all</button>
          <button class="tool-quiet" type="button" data-export="bibtex">BibTeX</button>
          <button class="tool-quiet" type="button" data-export="ris">RIS</button>
          <button class="tool-quiet" type="button" data-export="text">Text</button>
        </div></div>
      <p class="citation-empty" data-output-empty>Your formatted reference list will appear here.</p>
      <p class="citation-status" role="status" data-format-status></p>
      <button class="tool-quiet citation-retry" type="button" data-retry-format hidden>Try again</button>
      <div class="citation-paper" data-citation-paper hidden>
        <p data-paper-heading>${tool.heading}</p><ol data-citation-output class="citation-result"></ol>
      </div>
    </section>
    <dialog class="citation-panel citation-dialog" aria-labelledby="citation-import-heading" data-import-dialog>
      <form data-import-form>
        <h2 id="citation-import-heading">Import citations</h2>
        <p class="citation-dialog-description">Paste citation data or upload a bibliography file. Imported sources stay editable.</p>
        <fieldset class="citation-import-formats">
          <legend>Import format</legend>
          <div class="citation-style-choices">${formats.map(([value, label]) => `<label><input name="importFormat" type="radio" value="${value}"${value === 'auto' ? ' checked' : ''}><span>${label}</span></label>`).join('')}</div>
        </fieldset>
        <div class="tool-fields">
          <label><span>Citation data</span><textarea name="bibliography" rows="6" maxlength="180000"></textarea></label>
          <label><span>Choose a BibTeX, RIS, or CSL-JSON file</span><input type="file" accept=".bib,.bibtex,.ris,.json,text/plain,application/json" data-import-file></label>
        </div>
        <p class="citation-status" role="status" data-import-status></p>
        <div class="tool-actions citation-dialog-actions">
          <button class="tool-quiet" type="button" data-close-import>Cancel</button>
          <button class="citation-primary" type="submit" disabled>Import citations</button>
        </div>
      </form>
    </dialog>
    <dialog class="citation-panel citation-dialog" aria-labelledby="citation-clear-heading" data-clear-dialog>
      <h2 id="citation-clear-heading">Clear all sources?</h2>
      <p class="citation-dialog-description">This removes the bibliography saved in this browser.</p>
      <div class="tool-actions citation-dialog-actions">
        <button class="tool-quiet" type="button" data-cancel-clear autofocus>Cancel</button>
        <button class="citation-primary" type="button" data-confirm-clear>Clear sources</button>
      </div>
    </dialog>
  </div>`;
}

export function citationPage(id, origin) {
  const tool = citationTools[id];
  const title = tool.name;
  const path = '/tools/' + id;
  const url = origin + path;
  const trail = [['Home', '/'], ['Tools', '/tools'], [title, path]];
  const instructions = ['Choose a source type and add its publication details. Review any fields retrieved by autofill.',
    'Add the source to your list and check the formatted entry. Arrange numbered sources in their order of appearance.',
    'Copy the bibliography into your paper or export a file for later.'];
  const contents = `<main id="main-content" tabindex="-1" class="mx-auto box-border w-full max-w-[1120px] px-6 pb-16 pt-[40px] sm:px-8">
    ${scholarshipBreadcrumb(trail)}
    <h1 class="mt-5 text-page-title font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-section-title">${escape(title)}</h1>
    <p class="mt-3 max-w-[600px] text-body font-semibold leading-[1.55] text-muted text-pretty">${escape(tool.description)}</p>
    <noscript><p class="mt-4 text-control">Enable JavaScript to format and save citations.</p></noscript>
    ${citationWorkspace(id, tool)}
    <section id="citation-instructions" class="citation-guide mt-14 max-w-[680px]">
      <h2>${escape(tool.guideTitle)}</h2><p>${escape(tool.guide)}</p>
      <ol>${instructions.map(text => `<li>${escape(text)}</li>`).join('')}</ol>
      <p>Check the relevant style guide for special cases. ${tool.sources.map(([label, link]) => `<a href="${link}">${label}</a>`).join(' · ')}</p>
    </section>
    <section class="citation-guide mt-12 max-w-[680px]">
      <h2>${escape(comparisons[id])}</h2><p>${escape(tool.comparison)}</p>
    </section>
    <section class="citation-guide mt-12 max-w-[680px]">
      <h2>More citation generators</h2><nav class="citation-links" aria-label="More citation generators">${relatedLinks(id)}</nav>
    </section>
    <section class="mt-14 max-w-[620px]"><h2 class="text-card-title font-extrabold">Common questions</h2>
      ${tool.questions.map(([question, answer]) => `<div class="border-b border-border py-5">
        <h3 class="text-control font-bold">${escape(question)}</h3><p class="mt-1.5 text-control leading-[1.6] text-muted">${escape(answer)}</p></div>`).join('')}
    </section>
  </main>`;
  return { title, description: tool.description, trail, contents, marketing: true, connects: true,
    script: '/student-citations.mjs', stylesheet: '/student-tools.css', questions: tool.questions,
    banner: { heading: 'Finish your sources and find your next scholarship',
      description: 'Find scholarships matched to your profile.', action: 'Find My Scholarships' },
    structured: { '@context': 'https://schema.org', '@type': 'WebApplication', '@id': url + '#tool', name: title, url, description: tool.description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web', isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, citation: tool.sources.map(([, link]) => link) },
    howTo: { '@context': 'https://schema.org', '@type': 'HowTo', name: 'How to create a citation list', url: url + '#citation-instructions',
      step: instructions.map((text, index) => ({ '@type': 'HowToStep', position: index + 1, text })) },
  };
}
