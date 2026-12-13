import { bindAcademic, courseGradeThresholds, courseLetterGrade } from '../reference-academic.mjs';

const finalScores = [100, 90, 80, 70, 60, 50];
const termScores = [4, 3.7, 3.5, 3, 2.5, 2];
const tones = ['ink', 'red', 'green'];
const numeric = value => String(value ?? '').trim() === '' ? NaN : Number(value);
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const percent = value => Number(value.toFixed(1)) + '%';
const item = (label, value, tone = 'ink') => ({ label, value, tone });

function termProjection({ current, completed, target, term }) {
  const credits = completed + term;
  const previousPoints = current * completed;
  const canProject = inRange(current, 0, 4) && completed >= 0 && term > 0 &&
    Number.isFinite(credits * 4) && Number.isFinite(previousPoints);
  const projection = canProject ? termScores.map((score, index) => item(score.toFixed(1) + ' term',
    ((previousPoints + term * score) / credits).toFixed(2), index === 0 ? 'green' : 'ink')) : [];
  if (!canProject || !inRange(target, 0, 4)) return { projection, note: 'Fill in all four fields to see your number' };

  const required = (target * credits - previousPoints) / term;
  if (required > 4 + 1e-8) {
    const extra = target < 4 ? Math.ceil((target * completed - previousPoints) / (4 - target) - 1e-8) : 0;
    return { projection, score: '4.00', tone: 'red', noteTone: 'red',
      note: 'This target would take a ' + required.toFixed(2) + ' term GPA. It’s out of reach this term.' +
        (extra > 0 ? ' With straight A’s, it takes about ' + extra + ' more credits.' : '') };
  }
  if (required <= 0) return { projection, score: '0.00', tone: 'green', noteTone: 'green',
    note: 'You’ve already earned enough grade points to reach this target.' };
  return { projection, score: Math.min(required, 4).toFixed(2),
    note: required > current + 1e-8 ? 'This term needs a GPA above your current average.' : 'This target is at or below your current pace.' };
}

function finalProjection({ current, weight, target, exam }, targetMode) {
  const fraction = weight / 100;
  const base = current * (1 - fraction);
  const needed = grade => (grade - base) / fraction;
  const overall = grade => base + grade * fraction;
  const canProject = Number.isFinite(current) && fraction > 0 && weight <= 100;
  const projection = !canProject ? [] : targetMode ? courseGradeThresholds.map(([threshold, letter]) => {
    const value = needed(threshold);
    const label = (threshold === 60 ? 'Pass (D)' : letter) + ' (' + threshold + '%)';
    return value <= 1e-8 ? item(label, 'Locked in', 'green') :
      value > 100 + 1e-8 ? item(label, 'Not possible', 'red') : item(label, percent(value));
  }) : finalScores.map(score => {
    const grade = overall(score);
    return item(score + '% final', percent(grade) + ' (' + courseLetterGrade(grade) + ')');
  });
  if (!canProject || !inRange(current, 0, 100) || !inRange(targetMode ? target : exam, 0, 100)) {
    return { projection, note: 'Fill in all three fields to see your ' + (targetMode ? 'number' : 'grade') };
  }

  if (!targetMode) {
    const grade = overall(exam);
    const improved = grade >= current - 1e-8;
    return { projection, score: percent(grade), letter: courseLetterGrade(grade), tone: improved ? 'green' : 'ink',
      note: improved ? (grade > current + 1e-8 ? 'The final raised your grade from ' + percent(current) + '.' :
        'Your overall grade stayed at ' + percent(current) + '.') : 'Your overall grade fell from ' + percent(current) + ' after the final.' };
  }
  const required = needed(target);
  if (required <= 1e-8) return { projection, score: '0%', tone: 'green', noteTone: 'green',
    note: 'You’ve already secured your target. Even a zero on the final gets you there.' };
  if (required > 100 + 1e-8) return { projection, score: percent(required), tone: 'red', noteTone: 'red',
    note: 'This target is out of reach with the final alone. Check for extra credit or try the next grade down.' };
  return { projection, score: percent(Math.min(required, 100)),
    note: required > current + 1e-8 ? 'The final score you need is above your current average.' :
      'The final score you need is at or below your current average.' };
}

export function courseGradeResult(tool, values) {
  const numbers = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, numeric(value)]));
  return tool === 'gpa-planner' ? termProjection(numbers) : finalProjection(numbers, tool === 'final-grade-calculator');
}

function tone(node, selected) {
  for (const color of tones) node.classList.toggle('text-' + color, color === selected);
}

function bindProjection(form) {
  const score = form.querySelector('[data-course-score]');
  const letter = form.querySelector('[data-course-letter]');
  const note = form.querySelector('[data-course-note]');
  const table = form.querySelector('[data-course-projection]');
  const cells = [...table.querySelectorAll('[data-course-projection-value]')];
  function update() {
    const data = courseGradeResult(form.dataset.courseGrade, Object.fromEntries(new FormData(form)));
    score.textContent = data.score ?? '';
    score.hidden = !data.score;
    tone(score, data.tone ?? 'ink');
    if (letter) {
      letter.textContent = data.letter ?? '';
      letter.hidden = !data.letter;
    }
    note.textContent = data.note;
    tone(note, data.noteTone);
    note.classList.toggle('border-t', Boolean(data.score));
    note.classList.toggle('pt-3', Boolean(data.score));
    table.hidden = !data.projection.length;
    data.projection.forEach(({ value, tone: color }, index) => {
      cells[index].textContent = value;
      tone(cells[index], color);
    });
  }
  form.addEventListener('input', update);
}

if (typeof document !== 'undefined') {
  const form = document.querySelector('[data-course-grade]');
  if (form) {
    form.addEventListener('submit', event => event.preventDefault());
    if (form.dataset.courseGrade === 'weighted-grade-calculator') bindAcademic(location.pathname);
    else bindProjection(form);
  }
}
