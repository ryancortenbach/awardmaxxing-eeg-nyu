const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const durations = [8800, 9800, 12900];
const stillFrames = [7200, 7750, 9100];

const clamp = value => Math.max(0, Math.min(1, value));
const progress = (time, start, end) => clamp((time - start) / (end - start));
const ease = value => value ** 3 * (value * (value * 6 - 15) + 10);
const lerp = (start, end, amount) => start + (end - start) * amount;
const inside = (time, start, end) => time >= start && time < end;

function move(element, x, y, transform = '') {
  element.style.transform = `translate(${x}px,${y}px) ${transform}`;
}

function glide(x, y, nextX, nextY, amount) {
  const arc = Math.min(20, Math.abs(nextX - x) * .085) * 4 * amount * (1 - amount);
  return [lerp(x, nextX, amount), lerp(y, nextY, amount) - arc];
}

function pointer(tone = 'blue') {
  return `<span class="pointer pointer-${tone}"><svg viewBox="0 0 24 26"><path d="M2 2 7 23l4.4-8.6L21 12Z"/></svg></span>`;
}

function placePointer(element, time, frames, clicks = [], writing = false) {
  const first = frames[0][0];
  const last = frames.at(-1)[0];
  element.hidden = time < first || time >= last;
  if (element.hidden) return;
  const next = frames.findIndex(frame => frame[0] > time);
  const [start, x, y] = frames[next - 1];
  const [end, nextX, nextY] = frames[next];
  const amount = ease(progress(time, start, end));
  const position = glide(x, y, nextX, nextY, amount);
  const pulse = clicks.reduce((peak, click) => {
    const age = time - click;
    return age >= 0 && age < 350 ? Math.max(peak, 1 - ease(age / 350)) : peak;
  }, 0);
  const alpha = ease(progress(time, first, first + 160)) * (1 - ease(progress(time, last - 190, last)));
  element.style.setProperty('--pulse', pulse);
  element.style.setProperty('--cursor-fade', alpha);
  element.classList.toggle('is-writing', writing);
  move(element, ...position, `scale(${1 - .09 * pulse})`);
}

function type(element, value, time, start, cadence) {
  const elapsed = time - start;
  let count = 0;
  let nextLetter = 0;
  while (count < value.length && elapsed >= nextLetter) {
    const character = value[count];
    const rhythm = character === ' ' ? 1.27 : .8 + (count * 7 % 9) * .044;
    nextLetter += cadence * rhythm;
    count++;
  }
  const text = value.slice(0, count);
  if (element.textContent !== text) element.textContent = text;
  const writing = elapsed >= -80 && elapsed < nextLetter + 90;
  element.classList.toggle('type-active', writing);
  return writing;
}

function profile(stage) {
  stage.innerHTML = `<div class="demo-content">
    <div class="demo-card profile-card">
      <div class="profile-id"><div class="profile-avatar">J</div><div><strong class="profile-name" data-typed></strong><span class="profile-school" data-typed></span></div></div>
      <dl class="profile-details"><dt>GPA</dt><dd data-typed></dd><dt>Intended major</dt><dd data-typed></dd><dt>College generation</dt><dd data-typed></dd></dl>
    </div>
    <div class="profile-drop"><span class="file-icon"><img src="/home-assets/pdf-icon.png" alt=""></span><span data-file-label></span><span class="file-check" hidden>✓</span></div>
    <div class="drag-file"><span class="file-icon"><img src="/home-assets/pdf-icon.png" alt=""></span>Personal essay.pdf</div>
    ${pointer()}${pointer('teal')}${pointer('purple')}
  </div>`;
  const fields = [...stage.querySelectorAll('[data-typed]')];
  const cursors = [...stage.querySelectorAll('.pointer')];
  const file = stage.querySelector('.drag-file');
  const drop = stage.querySelector('.profile-drop');
  const label = stage.querySelector('[data-file-label]');
  const check = stage.querySelector('.file-check');
  return time => {
    const entries = [
      ['Jordan Reid', 960, 57], ['Lincoln High School', 2110, 57],
      ['3.8 / 4.0', 3270, 57], ['Biology', 4100, 64], ['First Gen', 4930, 54]
    ];
    const writing = entries.map(([value, start, cadence], index) => type(fields[index], value, time, start, cadence));
    placePointer(cursors[0], time, [[250,-25,73],[880,119,80],[1600,119,80],[2020,119,98],[3180,119,98],[3820,-28,62]],[880,2020],writing.slice(0,2).some(Boolean));
    placePointer(cursors[1], time, [[2470,420,122],[3130,320,128],[3670,320,128],[3970,320,148],[4470,320,148],[4810,320,169],[5540,320,169],[6120,425,139]],[3130,3970,4810],writing.slice(2).some(Boolean));
    const carryStart = 5470;
    const dockTime = 6710;
    const carry = ease(progress(time, carryStart, dockTime));
    file.hidden = !inside(time, carryStart, dockTime);
    const pull = (ease(progress(time + 14, carryStart, dockTime)) - ease(progress(time - 14, carryStart, dockTime))) / 28;
    const tilt = 5800 * pull + 2.4 * Math.sin(carry * Math.PI * 2) * Math.sin(carry * Math.PI);
    move(file, ...glide(422, 249, 68, 225, carry), `rotate(${tilt}deg)`);
    placePointer(cursors[2], time, [[carryStart,443,260],[dockTime,89,236],[6860,89,236],[7460,425,267]], [dockTime]);
    drop.classList.toggle('is-hovering', inside(time, 6400, 6710));
    drop.classList.toggle('is-ready', time >= 6710);
    check.hidden = time < 6710;
    label.textContent = time >= 6710 ? 'Personal essay.pdf' : 'Drop your essay here';
    label.style.opacity = time < 6710 ? 1 - ease(progress(time, 5970, 6110)) : 1;
  };
}

// Geometry from the AwardMaxxing app icon set.
const ruleIcons = [
  '<path d="M20 12a8 8 0 1 1-8-8M12 9v6m-3-3h6M19 3v5m-2.5-2.5h5"/>',
  '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  '<path d="m5 12 4 4L19 6"/>',
  '<path d="M2 4h12v8H2zM2 4l6 5 6-5"/>',
];

function ruleIcon(index) {
  return `<span class="rule-icon"><svg viewBox="${index === 3 ? '0 0 16 16' : '0 0 24 24'}" fill="none" stroke="currentColor" stroke-width="${index === 3 ? 1.45 : 1.8}" stroke-linecap="round" stroke-linejoin="round">${ruleIcons[index]}</svg></span>`;
}

function matches(stage) {
  stage.innerHTML = `<div class="demo-content">
    <div class="rule-flow">
      <div class="rule-row">${ruleIcon(0)}<span class="rule-label">When</span><span class="rule-value" data-rule-value><span></span></span></div>
      <div class="rule-row">${ruleIcon(1)}<span class="rule-label">If</span><span class="rule-value" data-rule-value><span></span></span><span class="rule-value" data-rule-value><span></span></span></div>
      <div class="rule-row">${ruleIcon(2)}<span class="rule-label">Then</span><span class="rule-value" data-rule-value><span></span></span></div>
      <div class="rule-row">${ruleIcon(3)}<span class="rule-label">Notify</span><span class="rule-value" data-rule-value><span></span></span></div>
    </div>
    ${pointer()}
  </div>`;
  const values = [...stage.querySelectorAll('[data-rule-value]')];
  const rows = [...stage.querySelectorAll('.rule-row')];
  const cursor = stage.querySelector('.pointer');
  const rules = [
    { placeholder:'Choose a trigger', value:'A new scholarship opens', click:750 },
    { placeholder:'Add a condition', value:'GPA 3.0+', click:2220 },
    { placeholder:'Add another', value:'Biology', click:3410 },
    { placeholder:'Choose an action', value:'Save to best matches', click:4500 },
    { placeholder:'Choose a channel', value:'Send an email', click:5950 }
  ];
  return time => {
    const writing = rules.map(({placeholder, value, click}, index) => {
      const chip = values[index];
      chip.classList.toggle('is-placeholder', time < click);
      if (time < click) {
        chip.firstElementChild.classList.remove('type-active');
        chip.firstElementChild.textContent = placeholder;
        return false;
      }
      return type(chip.firstElementChild, value, time, click + 100, 39);
    }).some(Boolean);
    rows[0].classList.toggle('is-configured', time >= 1730);
    rows[1].classList.toggle('is-configured', time >= 3830);
    rows[2].classList.toggle('is-configured', time >= 5460);
    rows[3].classList.toggle('is-configured', time >= 6600);
    const frames = [
      [240,424,62],[750,174,75],[1810,174,75],[2220,155,124],
      [2800,155,124],[3410,248,124],[3940,248,124],[4500,177,178],
      [5480,177,178],[5950,175,228],[6800,175,228],[7470,426,252]
    ];
    placePointer(cursor, time, frames, rules.map(rule => rule.click), writing);
  };
}

function application(stage) {
  stage.innerHTML = `<div class="demo-content">
    <div class="demo-card application">
      <div class="prompt-window"><div class="prompt-content">
        <div class="prompt"><div class="prompt-label">Why do you want to study <span class="prompt-ending">biology?<span class="required-mark">*</span></span></div><div class="prompt-answer"><span></span></div><div class="word-count"></div></div>
        <div class="prompt"><div class="prompt-label">How have you helped your <span class="prompt-ending">community?<span class="required-mark">*</span></span></div><div class="prompt-answer"><span></span></div><div class="word-count"></div></div>
      </div></div>
      <div class="prompt-scroll"><span></span></div>
      <div class="submit-demo" hidden><svg width="16" height="16" viewBox="0 0 12 12" fill="none"><path stroke="currentColor" stroke-width="1" stroke-linecap="round" fill="none" d="M6 6L1 11"></path><path stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" fill="none" d="M10.3985 1.84439L9.66444 4.07246L11.0969 5.9805C11.1907 6.10592 11.1032 6.28136 10.9482 6.2777L8.58627 6.22238L7.24326 8.13612C7.15517 8.26159 6.95895 8.22851 6.91139 8.0801L6.1861 5.81739L3.9234 5.09211C3.77499 5.04455 3.74191 4.84833 3.86737 4.76024L5.78112 3.41722L5.7258 1.05528C5.72214 0.900346 5.89807 0.812296 6.02299 0.906571L7.93104 2.33906L10.1591 1.60499C10.3055 1.55659 10.4469 1.69801 10.3985 1.84439Z"></path><g fill="currentColor"><path d="M11.7257 9.85355L10.9657 9.5143L10.629 8.74658C10.5195 8.41781 9.97971 8.41781 9.87015 8.74658L9.53349 9.5143L8.77349 9.85355C8.61036 9.90834 8.5 10.0622 8.5 10.2355C8.5 10.4087 8.61036 10.5627 8.77349 10.6174L9.53349 10.9567L9.87015 11.7244C9.92453 11.8888 10.0781 12 10.25 12C10.4219 12 10.5747 11.8888 10.6298 11.7244L10.9665 10.9567L11.7265 10.6174C11.8896 10.5627 12 10.4087 12 10.2355C12 10.0622 11.8888 9.90834 11.7257 9.85355Z"></path><path d="M3.22571 1.35355L2.46571 1.0143L2.12905 0.246575C2.01949 -0.0821918 1.47971 -0.0821918 1.37015 0.246575L1.03349 1.0143L0.273491 1.35355C0.110356 1.40834 0 1.56225 0 1.7355C0 1.90874 0.110356 2.06265 0.273491 2.11745L1.03349 2.45669L1.37015 3.22442C1.42453 3.3888 1.57807 3.5 1.75 3.5C1.92193 3.5 2.07467 3.3888 2.12985 3.22442L2.46651 2.45669L3.22651 2.11745C3.38964 2.06265 3.5 1.90874 3.5 1.7355C3.5 1.56225 3.38884 1.40834 3.22571 1.35355Z"></path></g></svg><span>Apply with AI</span></div>
      <div class="submit-demo is-sent" hidden>✓ Application submitted</div>
    </div>
    ${pointer()}
    <canvas class="application-confetti" width="800" height="600"></canvas>
  </div>`;
  const [first, second] = stage.querySelectorAll('.prompt-answer span');
  const prompts = stage.querySelector('.prompt-content');
  const wordCounts = [...stage.querySelectorAll('.word-count')];
  const firstEssay = 'I want to study why some plants survive in places where others can’t.';
  const secondEssay = 'I started a school garden and gave the food we grew to our local food pantry.';
  const scrollbar = stage.querySelector('.prompt-scroll');
  const thumb = scrollbar.firstElementChild;
  const [submit, sent] = stage.querySelectorAll('.submit-demo');
  const cursor = stage.querySelector('.pointer');
  const canvas = stage.querySelector('canvas');
  const paint = canvas.getContext('2d');
  paint?.scale(2, 2);
  const palette = ['#55a0ff', '#56bf7c', '#ffd369', '#ecafd0', '#a995ff'];
  // Onboarding's two-sided launch, scaled to the space inside this panel.
  const particles = [-1, 1].flatMap(side => Array.from({length:88}, (_,index) => ({
    x: side < 0 ? 0 : 400,
    y: 198 + (index * 17 % 42),
    delay: index % 3 * .07 + (index * 13 % 9) / 120,
    vx: -side * (150 + index * 83 % 325),
    vy: -(170 + index * 103 % 282),
    angle: (index * .618034 % 1) * Math.PI,
    spin: side * (2 + (index * 13 % 60) / 10),
    size: 4 + (index * 17 % 52) / 10,
    color: palette[index % palette.length]
  })));
  const pressAt = 9410;
  const submittedAt = 9630;
  const burstDuration = 1860;
  function celebrate(time) {
    canvas.hidden = !paint || !inside(time, submittedAt, submittedAt + burstDuration);
    if (canvas.hidden) return;
    const elapsed = time - submittedAt;
    paint.clearRect(0, 0, 400, 300);
    paint.globalAlpha = Math.min(.86, (burstDuration - elapsed) / 390);
    particles.forEach(({x,y,delay,vx,vy,angle,spin,size,color}) => {
      const age = elapsed / 1000 - delay;
      if (age < 0) return;
      const left = x + age * vx;
      const top = y + age * vy + 253 * age ** 2;
      if (left < -size || left > 400 + size || top < -size || top > 300 + size) return;
      paint.save();
      paint.fillStyle = color;
      paint.translate(left, top);
      paint.rotate(angle + age * spin);
      paint.fillRect(0, 0, size, size * (.36 + .5 * Math.abs(Math.sin(angle + 6 * age))));
      paint.restore();
    });
  }
  return time => {
    const firstWriting = type(first, firstEssay, time, 1050, 38);
    const secondWriting = type(second, secondEssay, time, 5360, 38);
    [first, second].forEach((answer, index) => {
      const words = answer.textContent.match(/\S+/g)?.length ?? 0;
      const label = `${words} ${words === 1 ? 'word' : 'words'}`;
      if (wordCounts[index].textContent !== label) wordCounts[index].textContent = label;
    });
    const scroll = ease(progress(time, 4110, 4950));
    move(prompts, 0, -160 * scroll);
    move(thumb, 0, 84 * scroll);
    scrollbar.classList.toggle('is-dragging', inside(time, 4070, 4990));
    submit.hidden = time >= submittedAt;
    const press = ease(progress(time, pressAt, pressAt + 80)) * (1 - ease(progress(time, pressAt + 90, submittedAt)));
    submit.style.setProperty('--button-press', press);
    const ready = first.textContent === firstEssay && second.textContent === secondEssay;
    submit.setAttribute('aria-disabled', String(!ready));
    sent.hidden = time < submittedAt;
    const mouse = [
      [310,425,88],[840,94,93],[3650,94,93],[4050,332,71],
      [4110,332,71],[4950,332,155],[5010,332,155],[5260,94,93],
      [8370,94,93],[9020,200,218],[submittedAt,200,218],[10150,-26,251]
    ];
    placePointer(cursor, time, mouse, [840,4050,5260,pressAt], firstWriting || secondWriting);
    celebrate(time);
  };
}

const descriptions = {
  profile: 'Three cursors fill Jordan Reid’s profile and drag a personal essay into the upload area.',
  matches: 'A cursor sets a new-award trigger and two eligibility conditions, then sets the rule to save matching awards and send an email.',
  application: 'One cursor answers two essay prompts, scrolls, and completes the demo with Apply with AI and confetti.'
};

const renderers = { profile, matches, application };
const panels = new Map();
const visiblePanels = new Set();
let frame;
let lastFrame;

function drawPanel(panel, time) {
  const elapsed = time % panel.duration;
  panel.render(elapsed);
  panel.scene.style.opacity = Math.min(
    ease(progress(elapsed, 0, 430)),
    1 - ease(progress(elapsed, panel.duration - 650, panel.duration - 90))
  );
  panel.scene.style.clipPath = `inset(0 ${100 * ease(progress(elapsed, panel.duration - 440, panel.duration - 45))}% 0 0)`;
}

function animate(now) {
  frame = undefined;
  const delta = lastFrame === undefined ? 0 : now - lastFrame;
  lastFrame = now;
  for (const panel of visiblePanels) {
    panel.elapsed += delta;
    drawPanel(panel, panel.elapsed);
  }
  scheduleAnimation();
}

function scheduleAnimation() {
  const shouldRun = !reduceMotion.matches && !document.hidden && visiblePanels.size > 0;
  if (shouldRun && frame === undefined) {
    frame = requestAnimationFrame(animate);
  } else if (!shouldRun) {
    cancelAnimationFrame(frame);
    frame = undefined;
    lastFrame = undefined;
  }
}

const resize = new ResizeObserver(entries => {
  for (const entry of entries) {
    const panel = panels.get(entry.target);
    panel.stage.style.transform = `scale(${entry.contentRect.width / 400})`;
  }
});
const observeVisibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const panel = panels.get(entry.target);
    if (entry.isIntersecting) {
      if (!panel.started) {
        panel.started = true;
        panel.elapsed = 0;
      }
      visiblePanels.add(panel);
    } else {
      visiblePanels.delete(panel);
    }
  }
  scheduleAnimation();
}, { threshold: .15 });

document.querySelectorAll('[data-home-start-demo]').forEach((shell, index) => {
  const name = shell.dataset.homeStartDemo;
  const create = renderers[name];
  if (!create) return;

  const stage = document.createElement('div');
  stage.className = 'demo-stage';
  stage.setAttribute('role', 'img');
  stage.setAttribute('aria-label', descriptions[name]);
  shell.append(stage);

  const render = create(stage);
  const panel = { stage, render, scene: stage.firstElementChild, duration: durations[index], still: stillFrames[index], elapsed: 0, started: false };
  panels.set(shell, panel);
  drawPanel(panel, panel.still);
  shell.hidden = false;
  resize.observe(shell);
  observeVisibility.observe(shell);
});

reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches) {
    for (const panel of panels.values()) drawPanel(panel, panel.still);
  }
  scheduleAnimation();
});
document.addEventListener('visibilitychange', scheduleAnimation);
