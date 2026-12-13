import { compareResumeTerms } from './resume-analysis.mjs';

const panel = 'rounded-panel border border-border bg-white p-5 shadow-card-soft sm:p-6';
function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function bindResume(path) {
  if (path !== '/tools/resume-checker') return;
  const input = document.querySelector('input[aria-label="Upload resume PDF"]');
  const drop = input?.previousElementSibling;
  const label = [...document.querySelectorAll('main div')].find(
    (el) => !el.children.length && el.textContent.trim() === 'Resume score'
  );
  if (!input || !drop || !label) return;
  const original = drop.cloneNode(true);
  const hint = label.nextElementSibling;
  const score = make('div', '', 'mt-1.5 text-headline font-extrabold leading-none text-ink tabular-nums');
  label.after(score);
  const results = make('div', undefined, 'space-y-5');
  results.setAttribute('aria-live', 'polite');
  drop.after(results);
  let busy = false;

  function reset() {
    drop.replaceChildren(...[...original.childNodes].map((node) => node.cloneNode(true)));
    drop.hidden = false;
    drop.style.display = '';
    hint.hidden = false;
    score.textContent = '';
    results.replaceChildren();
    input.value = '';
  }

  function show(file, result) {
    drop.hidden = true;
    drop.style.display = 'none';
    hint.hidden = true;
    score.textContent = result.score + '/100';
    const summary = make(
      'div',
      undefined,
      'flex items-center justify-between gap-3 rounded-panel border border-border bg-white px-5 py-4 shadow-card-soft'
    );
    const fileDetails = make('div', undefined, 'min-w-0');
    const reopen = make(
      'button',
      'Scan another',
      'tap-scale shrink-0 rounded-control px-3 py-2 text-control font-bold text-accent'
    );
    reopen.type = 'button';
    reopen.addEventListener('click', reset);
    fileDetails.append(
      make('div', file.name, 'truncate text-control font-extrabold text-ink'),
      make(
        'div',
        result.words.toLocaleString('en-US') + ' words · ' + result.bullets + ' bullets',
        'text-meta font-semibold text-muted-2'
      )
    );
    summary.append(fileDetails, reopen);
    const checks = make('section', undefined, panel);
    const list = make('ul', undefined, 'mt-3 space-y-3.5');
    for (const check of result.checks) {
      const line = make('li', undefined, 'flex items-start gap-2.5');
      const symbols = {
        pass: ['✓', 'text-green', 'Pass'],
        warn: ['!', 'text-warning-badge-foreground', 'Review'],
        fail: ['×', 'text-red', 'Needs work'],
      };
      const [symbol, color, meaning] = symbols[check.status];
      const marker = make('span', symbol, 'mt-0.5 shrink-0 text-control font-bold ' + color);
      marker.setAttribute('aria-label', meaning);
      const info = make('div');
      info.append(
        make('strong', check.label, 'text-control font-extrabold text-ink'),
        make('p', check.detail, 'mt-0.5 text-control font-semibold leading-[1.55] text-muted')
      );
      line.append(marker, info);
      list.append(line);
    }
    checks.append(make('h2', 'Checks', 'text-control font-extrabold text-ink'), list);

    const match = make('section', undefined, panel);
    const description = make(
      'textarea',
      undefined,
      'field-ring mt-3 block w-full resize-y rounded-xl border-[1.5px] border-input-border px-4 py-3 text-control font-semibold text-ink'
    );
    description.rows = 5;
    description.placeholder = 'Paste the description here…';
    description.setAttribute('aria-label', 'Job or scholarship description');
    const matches = make('div', undefined, 'mt-4 space-y-3');
    description.addEventListener('input', () => {
      const { found, missing } = compareResumeTerms(result.text, description.value);
      matches.replaceChildren();
      for (const [terms, title, tint] of [
        [found, 'On your resume', 'border-green/30 bg-green-tint text-green'],
        [missing, 'Missing', 'border-red/30 bg-red-tint text-red'],
      ]) {
        if (!terms.length) continue;
        const chips = make('div', undefined, 'mt-1.5 flex flex-wrap gap-1.5');
        chips.append(
          ...terms.map((word) =>
            make('span', word, 'rounded-full border px-2.5 py-1 text-meta font-bold ' + tint)
          )
        );
        const box = make('div');
        box.append(
          make('div', title + ' (' + terms.length + ')', 'text-meta font-bold uppercase text-muted-2'),
          chips
        );
        matches.append(box);
      }
    });
    match.append(
      make('h2', 'Match it to a posting', 'text-control font-extrabold text-ink'),
      make(
        'p',
        'Paste a job, program, or scholarship description to compare keywords.',
        'mt-1 text-meta font-semibold text-muted'
      ),
      description,
      matches
    );
    results.replaceChildren(summary, checks, match);
    reopen.focus();
  }

  async function analyze(file) {
    if (!file || busy) return;
    reset();
    busy = true;
    drop.disabled = true;
    drop.lastElementChild.textContent = 'Reading your resume…';
    try {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf')
        throw Error('Choose a PDF file.');
      if (file.size > 8 * 1024 * 1024) throw Error('Choose a PDF under 8 MB.');
      const response = await fetch('/reference-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf' },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      show(file, result);
    } catch (error) {
      reset();
      const notice = make('span', error.message, 'max-w-[420px] text-control font-semibold text-red');
      notice.setAttribute('role', 'status');
      drop.append(notice);
    } finally {
      drop.disabled = false;
      input.value = '';
      busy = false;
    }
  }

  drop.addEventListener('click', () => input.click());
  drop.addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('border-accent');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('border-accent'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('border-accent');
    analyze(event.dataTransfer.files[0]);
  });
  input.addEventListener('change', () => analyze(input.files[0]));
}
