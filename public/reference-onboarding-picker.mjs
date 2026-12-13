import { countryCodes } from './reference-onboarding-facets.mjs';
import { referenceVocabulary } from './reference-onboarding-vocabulary.mjs';
import { schoolBadgeLogoPath } from './onboarding-school-logos.mjs';
import { iconBodies, majorIconCatalog } from './onboarding-major-icons-data.mjs';

export const pickerSearchKey = (value) => value.toLowerCase().normalize('NFKD')
  .replace(/\p{M}/gu, '').replace(/['’]/g, '').replace(/&/g, ' and ')
  .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
const optionKeys = new WeakMap();
const flagSlots = new Map(countryCodes.map((code, index) => [code, index]));
export function countryFlagPosition(code) {
  const slot = flagSlots.get(code);
  return slot === undefined ? '' : (-21 * (slot % 16)) + 'px ' + (-14 * Math.floor(slot / 16)) + 'px';
}
export function pickerIcon(symbol) {
  if (!/^(?:state-[A-Z]{2}|major-[a-z]+|faith-[a-z]+)$/.test(symbol)) return '';
  return '<svg class="onb-picker-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<use href="/onboarding-choice-icons.svg#' + symbol + '"/></svg>';
}

const faithSymbols = new Map([
  ['none', 'none'], ['non religious', 'none'], ['atheist', 'none'], ['agnostic', 'question'],
  ['hindu', 'lotus'], ['buddhist', 'wheel'], ['muslim', 'crescent'], ['jewish', 'david'],
  ['jain', 'hand'], ['sikh', 'khanda'], ['pagan wiccan', 'pentacle'],
  ['orthodox christian', 'orthodox'], ['unitarian universalist', 'chalice'],
  ...['amish', 'baptist', 'catholic', 'christian', 'church of jesus christ of latter day saints',
    'disciples of christ', 'episcopalian', 'evangelical', 'lutheran', 'mennonite', 'methodist',
    'presbyterian', 'quaker', 'united methodist'].map(value => [value, 'cross']),
]);

export function religionPickerIcon(label, canonical = label) {
  const symbol = faithSymbols.get(pickerSearchKey(canonical)) ?? faithSymbols.get(pickerSearchKey(label)) ?? 'book';
  return pickerIcon('faith-' + symbol);
}
export function schoolPickerIcon(id) {
  const asset = schoolBadgeLogoPath(id);
  const icon = asset ? '<img src="' + asset + '" alt="" width="19" height="19" loading="lazy" decoding="async">'
    : pickerIcon('major-education');
  return '<span class="onb-picker-icon onb-picker-school-badge" aria-hidden="true">' + icon + '</span>';
}

export function prioritizeSchoolOptions(options, region) {
  const ranked = options.map(option => {
    const local = Boolean(region && option[4]?.includes(region));
    const [size = 0, publicFourYear = 0, research = 0] = local ? option[5] ?? [] : [];
    return { option, local, logo: Boolean(schoolBadgeLogoPath(option[0])), size, publicFourYear, research };
  });
  // This order is the tie-breaker within each search match tier.
  return ranked.sort((a, b) => Number(b.local) - Number(a.local) ||
    Number(b.logo) - Number(a.logo) || b.research - a.research ||
    b.publicFourYear - a.publicFourYear || b.size - a.size)
    .map(entry => entry.option);
}

const majorIconLight = '#b6b6b6';
const majorIconDark = '#555555';
const featuredMajorIcons = {
  briefcase: '<path fill="' + majorIconLight + '" d="M5 7h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13a23 23 0 0 0 18 0"/>',
  nurse: '<path fill="' + majorIconLight + '" d="M12 5.6C8.4 1.9 2 4.1 2 9.5c0 5.1 5.4 9.1 10 12.2 4.6-3.1 10-7.1 10-12.2 0-5.4-6.4-7.6-10-3.9Z"/><path d="M1.5 12.5h6.3l2.1-3.8 3.4 7 2.3-3.2h6.9"/>',
  brain: '<path fill="' + majorIconDark + '" d="M12 5.6c0-3.2-4.8-4.5-6.6-.7-3.9 1.3-4.4 6.4-1.1 8.1-1.8 1.6-1.2 4.4.9 5.1.5 4.1 6.8 4.6 6.8.3Z"/><path fill="' + majorIconLight + '" d="M12 5.6c0-3.2 4.8-4.5 6.6-.7 3.9 1.3 4.4 6.4 1.1 8.1 1.8 1.6 1.2 4.4-.9 5.1-.5 4.1-6.8 4.6-6.8.3Z"/>',
  'heart-rate-monitor': '<path fill="' + majorIconLight + '" d="M6 5h12v4a6 6 0 0 1-12 0ZM12 16c-4.1 0-7.3 1.9-8.6 4.5a1.2 1.2 0 0 0 1 1.7h15.2a1.2 1.2 0 0 0 1-1.7C19.3 17.9 16.1 16 12 16Z"/><path fill="' + majorIconDark + '" d="M6 3.2a13.6 13.6 0 0 1 12 0v5.1a10.6 10.6 0 0 0-12 0Z"/><path d="M13 19.4h3"/>',
  telescope: '<path stroke="' + majorIconLight + '" d="M16.4 2.5c-4 4-.1 9.1-4 13-2.7 2.6-5.7-1.8-9.9 2.1" stroke-width="2.6"/><path d="M17.7 6.4c1.4.4 2.7.3 4.1-.3M7.6 13.3c1.7-2.8 4.2-2.1 6.6-1.3m-6.6 1.3c-1.7 2.9 2.8 5.2.2 8.2m8.6-16 2.1 2.1M10 13.2l2.4 2.4m-7.1 3.8 1.5 1.5"/>',
  satellite: '<path fill="' + majorIconLight + '" d="m10 3 4 3-3 4-4-2Zm1 7 4-1 3 4-3 2-2 4h7v2H4v-2h3a6 6 0 0 1 4-9Z"/><path d="m8 4-2 3m7 1-3 4m0 2h6m-5 5h9"/><circle cx="15" cy="12" r="2.4" fill="' + majorIconDark + '" stroke="none"/>',
  'device-desktop': '<path fill="' + majorIconLight + '" d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="m9 8-2 2 2 2m6-4 2 2-2 2m-3 5v4m-4 0h8"/>',
  'book-2': '<path fill="' + majorIconLight + '" d="M5 3h13a2 2 0 0 1 2 2v15H7a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2Z"/><path d="M20 16H7a2 2 0 0 0 0 4h13M9 7h7m-7 3h5"/>',
};

function majorIconLayers(body) {
  const outline = body.replace(/ stroke="currentColor"| stroke-width="2"/g, '')
    .replaceAll('fill="currentColor"', 'fill="' + majorIconDark + '"');
  const hulls = Array.from(outline.matchAll(/<path\b[^>]*\bd="([Mm][^Mm]*?[Zz])[^"]*"/g),
    ([, d]) => '<path d="' + d + '"/>').join('');
  return '<g fill="' + majorIconLight + '" stroke="none">' + hulls + '</g>' +
    '<g stroke="' + majorIconLight + '" stroke-width="2.8">' + outline + '</g>' + outline;
}

export function majorPickerIcon(label, canonical = label) {
  const key = pickerSearchKey(label);
  const canonicalKey = canonical === label ? key : pickerSearchKey(canonical);
  const icon = Object.hasOwn(majorIconCatalog, key) ? majorIconCatalog[key] :
    Object.hasOwn(majorIconCatalog, canonicalKey) ? majorIconCatalog[canonicalKey] : 'book-2';
  const featured = Object.hasOwn(featuredMajorIcons, icon) ? featuredMajorIcons[icon] : null;
  return '<svg class="onb-picker-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="' + majorIconDark + '" ' +
    'stroke-width="' + (featured ? '1.8' : '1.3') + '" stroke-linecap="round" stroke-linejoin="round">' +
    (featured ? featured.replace(/<path fill=/g, '<path stroke="none" fill=') : majorIconLayers(iconBodies[icon])) + '</svg>';
}

export function vocabularyOptions(dimension, country, fallback) {
  const vocabulary = referenceVocabulary[dimension];
  if (!vocabulary) return fallback;
  const byName = new Map(fallback.map(option => [pickerSearchKey(option[1]), option]));
  const options = new Map();
  for (const { l: label, to, a: aliases, c: scope, keep, r: regions } of vocabulary.entries) {
    if (scope && scope !== country) continue;
    const key = pickerSearchKey(label);
    if (options.has(key)) continue;
    const [id, , fallbackAliases = []] = byName.get(key) ?? [];
    const committed = keep ? label : vocabulary.canonical[to] ?? label;
    options.set(key, [id ?? to ?? key, label,
      [...new Set([...(aliases ?? []), ...fallbackAliases])], committed, regions]);
    byName.delete(key);
  }
  return [...options.values(), ...byName.values()];
}

function boundedDistance(left, right, limit) {
  if (Math.abs(left.length - right.length) > limit) return limit + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  let current = new Array(right.length + 1);
  for (let row = 1; row <= left.length; row += 1) {
    current[0] = row;
    let minimum = row;
    for (let column = 1; column <= right.length; column += 1) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + Number(left[row - 1] !== right[column - 1]),
      );
      minimum = Math.min(minimum, current[column]);
    }
    if (minimum > limit) return limit + 1;
    [current, previous] = [previous, current];
  }
  return previous[right.length];
}

function keysFor(option) {
  let keys = optionKeys.get(option);
  if (!keys) {
    const label = pickerSearchKey(option[1]);
    keys = {
      label,
      stored: option[3] ? pickerSearchKey(option[3]) : label,
      aliases: (option[2] ?? []).map(pickerSearchKey),
      words: label.split(' '),
    };
    optionKeys.set(option, keys);
  }
  return keys;
}

export function exactPickerOption(options, query) {
  const term = pickerSearchKey(query);
  if (!term) return undefined;
  let alias;
  let sharedAlias = false;
  for (const option of options) {
    const { label, aliases } = keysFor(option);
    if (label === term) return option;
    if (aliases.includes(term)) {
      sharedAlias = Boolean(alias);
      alias = option;
    }
  }
  return sharedAlias ? undefined : alias;
}

export function matchOptions(options, query, selected = [], limit = Infinity) {
  const term = pickerSearchKey(query);
  const picked = new Set(selected.map(pickerSearchKey));
  const tokens = term.split(/\s+/).filter(Boolean);
  const [exact, aliases, prefixes, wordMatches, aliasWords, contains, aliasContains, fuzzy] =
    [[], [], [], [], [], [], [], []];
  if (!term) return options.filter(option => !picked.has(keysFor(option).stored)).slice(0, limit);
  const fuzzyCandidates = [];
  for (const option of options) {
    const { label, stored, aliases: otherNames, words } = keysFor(option);
    if (picked.has(stored)) continue;
    if (label === term) exact.push(option);
    else if (otherNames.includes(term)) aliases.push(option);
    else if (label.startsWith(term)) prefixes.push(option);
    else if (label.includes(' ' + term)) wordMatches.push(option);
    else if (otherNames.some(alias => alias.startsWith(term) || alias.includes(' ' + term))) aliasWords.push(option);
    else if (term.length >= 3 && label.includes(term)) contains.push(option);
    else if (term.length >= 3 && otherNames.some(alias => alias.includes(term))) aliasContains.push(option);
    else fuzzyCandidates.push([option, words]);
  }
  const directHits = [...exact, ...aliases, ...prefixes, ...wordMatches, ...aliasWords, ...contains, ...aliasContains];
  if (directHits.length < Math.min(8, limit) && term.length >= 3) {
    for (const [option, words] of fuzzyCandidates) {
      const distances = tokens.map((word) => {
        const limit = Math.max(1, Math.floor(word.length / 4));
        return Math.min(...words.map((part) => boundedDistance(word, part, limit)));
      });
      if (
        distances.every((distance, index) => distance <= Math.max(1, Math.floor(tokens[index].length / 4)))
      ) {
        fuzzy.push([option, Math.max(...distances)]);
      }
    }
  }
  fuzzy.sort((a, b) => a[1] - b[1]);
  return [...directHits, ...fuzzy.map(([option]) => option)].slice(0, limit);
}

export function attachOnboardingPicker(root, config) {
  let menu = null;
  function updateCountryInputFlag(input, settings) {
    if (!settings.countryFlags) return;
    const flag = input.previousElementSibling;
    const position = countryFlagPosition(exactPickerOption(settings.options, input.value)?.[0]);
    flag.hidden = !position;
    flag.style.backgroundPosition = position;
  }
  function setInputValue(input, settings, value) {
    input.value = value;
    updateCountryInputFlag(input, settings);
  }
  function close() {
    if (!menu) return;
    menu.input.setAttribute('aria-expanded', 'false');
    menu.input.removeAttribute('aria-activedescendant');
    const { list } = menu;
    list.hidden = true;
    if (list.hasAttribute('data-onb-region-menu')) {
      list.inert = true;
    } else {
      list.removeAttribute('data-picker-position');
      list.style.removeProperty('max-height');
    }
    root.removeAttribute('data-onb-picker-contained');
    menu = null;
  }
  function fitMenu() {
    const visual = window.visualViewport;
    const height = visual?.height ?? window.innerHeight;
    const top = visual?.offsetTop ?? 0;
    const active = document.activeElement;
    const keyboard = active?.matches('[data-onb-picker]') && root.contains(active) &&
      visual?.scale === 1 && window.innerHeight - height > 100;
    const activityForm = active?.closest('[data-onb-step="caActivities"], [data-onb-step="usOrgs"]');
    const countryMenu = menu?.settings.countryFlags;
    const coarsePointer = matchMedia('(pointer: coarse)').matches;
    const contained = Boolean(menu && !keyboard && !countryMenu && activityForm && height <= 560);
    const compact = Boolean((activityForm || countryMenu) && keyboard && height <= 240);
    root.toggleAttribute('data-onb-picker-keyboard', keyboard);
    root.toggleAttribute('data-onb-picker-contained', contained);
    root.toggleAttribute('data-onb-picker-compact', compact);
    if (keyboard) {
      root.style.setProperty('--onb-keyboard-height', height + 'px');
      root.style.setProperty('--onb-keyboard-top', top + 'px');
    }
    if (!menu) return;
    const { input, list } = menu;
    const bottom = top + height;
    const bounds = input.getBoundingClientRect();
    const footerTop = input.closest('form')?.querySelector('.onb-geo-footer')?.getBoundingClientRect().top;
    const end = footerTop == null ? bottom : Math.min(footerTop, bottom);
    const below = end - bounds.bottom - 12;
    const countryPopup = Boolean(countryMenu && !keyboard);
    list.toggleAttribute('data-onb-country-popup', countryPopup);
    if (countryPopup) {
      const content = input.closest('.onb-content');
      const headerBottom = root.querySelector('.onb-geo-header').getBoundingClientRect().bottom;
      const pane = content.getBoundingClientRect();
      const above = bounds.top - Math.max(top, headerBottom, pane.top) - 12;
      const openAbove = below < 62 && above > below;
      list.removeAttribute('data-picker-position');
      list.toggleAttribute('data-onb-country-above', openAbove);
      list.style.maxHeight = Math.max(48, Math.min(openAbove ? 124 : 264, openAbove ? above : below)) + 'px';
      const missingInput = bounds.bottom + 8 - Math.min(pane.bottom, end);
      if (missingInput > 0 && content.scrollHeight > content.clientHeight) {
        content.scrollBy({ top: missingInput, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      }
      return;
    }
    list.removeAttribute('data-onb-country-above');
    const school = menu.settings.schoolIcons;
    const region = input.dataset.onbPicker === 'studyRegion';
    const phoneSchool = school && matchMedia('(max-width:430px) and (orientation:portrait)').matches;
    const tabletSchool = school && matchMedia('(min-width:640px) and (orientation:portrait)').matches;
    const shortRegion = region && matchMedia('(max-height:500px) and (orientation:landscape)').matches;
    const inline = keyboard || shortRegion || below < 145 || (!region &&
      (phoneSchool || (!tabletSchool && coarsePointer) || height <= 700));
    list.toggleAttribute('data-picker-position', inline);
    if (inline) list.dataset.pickerPosition = 'inline';
    const menuLimit = activityForm && keyboard && height >= 620 ? 264 : Math.max(128, height * .37);
    let menuHeight = Math.min(264, inline ? menuLimit : below);
    if (phoneSchool && !keyboard) menuHeight = Math.min(menuHeight, Math.max(55, below));
    if (shortRegion && !keyboard) menuHeight = Math.min(menuHeight, Math.max(55, below));
    if (keyboard || contained) {
      const content = input.closest('.onb-content');
      const field = input.closest('.onb-inline-tag-input') ?? input;
      const header = root.querySelector('.onb-geo-header');
      const gutter = Number.parseFloat(getComputedStyle(content).paddingBottom);
      const available = end - header.getBoundingClientRect().bottom - field.getBoundingClientRect().height - gutter - 12;
      menuHeight = Math.min(menuHeight, Math.max(compact ? 41 : 48, available));
      requestAnimationFrame(() => {
        if (menu?.input !== input) return;
        const scroller = content.getBoundingClientRect();
        const fieldTop = field.getBoundingClientRect().top - scroller.top - 4;
        const hiddenMenu = list.getBoundingClientRect().bottom + gutter - Math.min(end, scroller.bottom);
        content.scrollTop += fieldTop < 0 ? fieldTop : Math.min(fieldTop, Math.max(0, hiddenMenu));
      });
    }
    list.style.maxHeight = menuHeight + 'px';
  }
  function highlight(index) {
    if (!menu.rows.length) return;
    if (index === menu.rendered) appendOptions();
    menu.selected = (index + menu.rendered) % menu.rendered;
    const buttons = menu.list.querySelectorAll('[role=option]');
    buttons.forEach((option, candidate) =>
      option.setAttribute('aria-selected', String(candidate === menu.selected)),
    );
    const choice = buttons[menu.selected];
    menu.input.setAttribute('aria-activedescendant', choice.id);
    const bounds = choice.getBoundingClientRect();
    const viewport = menu.list.getBoundingClientRect();
    if (bounds.top < viewport.top) menu.list.scrollTop += bounds.top - viewport.top;
    else if (bounds.bottom > viewport.bottom) menu.list.scrollTop += bounds.bottom - viewport.bottom;
  }
  function show(input) {
    const field = input.dataset.onbPicker;
    if (menu?.input !== input) close();
    const list = root.querySelector('#' + input.getAttribute('aria-controls'));
    const settings = config(field);
    if (!list || !settings) return;
    updateCountryInputFlag(input, settings);
    const { options, selected, freeText } = settings;
    const query = input.value.trim();
    if (!query && settings.openWhenEmpty === false) {
      close();
      return;
    }
    const rows = matchOptions(query ? options : settings.emptyOptions ?? options, query, selected, settings.maxOptions);
    const firstMatch = rows[0];
    const key = pickerSearchKey(query);
    const canAddUnlisted = settings.addUnlisted && key && query.length <= 250 && !['none', 'other'].includes(key) &&
      !selected.some(label => pickerSearchKey(label) === key) &&
      !(settings.isListed ? settings.isListed(key) : exactPickerOption(options, query));
    const noFacetMatch = settings.facetAlternatives && key && !rows.length && !canAddUnlisted && !'none'.startsWith(key);
    if (settings.facetAlternatives) {
      if (!noFacetMatch && !canAddUnlisted && !selected.includes('None')) rows.unshift(['none', 'None']);
      if (!selected.includes('Other') && !rows.some(([, label]) => label === 'Other')) rows.push(['other', 'Other']);
    }
    if (canAddUnlisted) {
      const other = rows.findIndex(([id]) => id === 'other');
      rows.splice(other < 0 ? rows.length : other, 0, [null, query]);
    }
    if (freeText && query && rows.length === 0) rows.push([null, query]);
    let enterDefault;
    if (settings.tagKeyboard) {
      enterDefault = firstMatch;
      if (query) {
        const typedOption = rows.find(([id, label]) => id !== null && pickerSearchKey(label) === key);
        const customOption = rows.find(([id]) => id === null);
        const fallback = key && 'none'.startsWith(key) ? 'none' : 'other';
        enterDefault = typedOption ?? firstMatch ?? customOption ?? rows.find(([id]) => id === fallback);
      }
    }
    menu = { input, list, rows, rendered: 0, selected: -1, enterDefault, settings };
    input.setAttribute('aria-expanded', 'true');
    list.inert = false;
    list.hidden = false;
    fitMenu();
    list.replaceChildren();
    if (!rows.length || noFacetMatch) {
      const notice = document.createElement('div');
      notice.className = 'onb-picker-empty';
      notice.setAttribute('role', 'status');
      notice.textContent = query ? 'No matches for “' + query + '”.' : 'No options available.';
      if (noFacetMatch && rows.length) notice.append(' Choose Other if none of the listed options fit.');
      list.append(notice);
      if (!rows.length) {
        input.removeAttribute('aria-activedescendant');
        return;
      }
    }
    appendOptions();
    list.scrollTop = 0;
    if (settings.highlightFirst !== false) highlight(0);
    else input.removeAttribute('aria-activedescendant');
  }
  function appendOptions() {
    const { list, rows, rendered, settings } = menu;
    const end = Math.min(rendered + 60, rows.length);
    const content = document.createDocumentFragment();
    for (let index = rendered; index < end; index++) {
      const [id, title, , canonical = title] = rows[index];
      const option = document.createElement('div');
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.id = list.id + '-' + index;
      option.dataset.pickerIndex = String(index);
      if (id === 'none' || pickerSearchKey(title) === 'none') {
        option.setAttribute('data-onb-none-option', '');
      }
      const flagPosition = settings.countryFlags && countryFlagPosition(id);
      if (flagPosition) {
        const flag = document.createElement('span');
        flag.className = 'onb-country-flag';
        flag.setAttribute('aria-hidden', 'true');
        flag.style.backgroundPosition = flagPosition;
        option.append(flag);
      }
      if (settings.stateOutlines && id) {
        option.insertAdjacentHTML('beforeend', pickerIcon('state-' + id));
      } else if (settings.majorIcons) {
        option.insertAdjacentHTML('beforeend', majorPickerIcon(title, canonical));
      } else if (settings.schoolIcons) {
        option.insertAdjacentHTML('beforeend', schoolPickerIcon(id));
      }
      option.append(id === null ? 'Add “' + title + '”' : title);
      content.append(option);
    }
    menu.rendered = end;
    list.append(content);
  }
  function choose(index) {
    const updated = menu?.rows[index];
    if (!updated) return;
    const { input, settings } = menu;
    close();
    settings.select(updated);
    setInputValue(input, settings, settings.multi ? '' : (updated[3] ?? updated[1]));
    if (settings.multi && input === document.activeElement) show(input);
  }

  root.addEventListener('error', (event) => {
    const image = event.target;
    if (!image.matches?.('.onb-picker-school-badge > img')) return;
    image.insertAdjacentHTML('afterend', pickerIcon('major-education'));
    image.remove();
  }, true);
  root.addEventListener('focusin', (event) => {
    if (!event.target.matches('[data-onb-picker]')) return;
    show(event.target);
    if (!matchMedia('(pointer: coarse)').matches) event.target.select();
  });
  root.addEventListener('input', (event) => {
    if (!event.target.matches('[data-onb-picker]')) return;
    const settings = config(event.target.dataset.onbPicker);
    settings?.change?.(event.target.value);
    show(event.target);
  });
  root.addEventListener('focusout', (event) => {
    if (event.target.matches('[data-onb-picker]')) requestAnimationFrame(fitMenu);
    if (menu?.input !== event.target) return;
    const { input, settings } = menu;
    close();
    if (settings.strict) {
      if (settings.value() && !input.value.trim()) settings.select([null, '']);
      setInputValue(input, settings, settings.value());
    }
  });
  root.addEventListener('mousedown', (event) => {
    // Safari dispatches this after a touch even when pointerdown was canceled.
    // Keep the inline list in place until the click commits the option or activates a nearby control.
    if (event.button !== 0 || !menu) return;
    const action = event.target.closest('[data-onb-remove], [data-onb-next], [data-onb-save], [data-onb-optional-skip]');
    const sameForm = action && action.closest('form') === menu.input.closest('form');
    const submitsStrictPicker = sameForm && menu.settings.strict && action.matches('[data-onb-next]');
    if (menu.list.contains(event.target) || (sameForm && !submitsStrictPicker)) event.preventDefault();
  });
  root.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const target = event.target.closest('[data-picker-index]');
    if (target && menu?.list.contains(target)) highlight(Number(target.dataset.pickerIndex));
  });
  root.addEventListener('scroll', (event) => {
    if (event.target !== menu?.list || menu.rendered === menu.rows.length) return;
    const { list } = menu;
    if (list.scrollHeight - list.scrollTop - list.clientHeight < 72) appendOptions();
  }, true);
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-picker-index]');
    if (target && menu?.list.contains(target)) choose(Number(target.dataset.pickerIndex));
    else if (event.target.matches('[data-onb-picker]') && !menu) show(event.target);
    else if (menu && !menu.input.closest('.onb-picker').contains(event.target)) close();
  });
  root.addEventListener('keydown', (event) => {
    const input = event.target;
    if (!input.matches('[data-onb-picker]') || event.isComposing) return;
    if (event.key === 'Escape' && menu) {
      event.preventDefault();
      const { settings } = menu;
      if (settings.strict) setInputValue(input, settings, settings.value());
      close();
      if (settings.tagKeyboard) input.blur();
    } else if (event.key === 'Backspace' && !input.value &&
        (menu?.settings ?? config(input.dataset.onbPicker))?.tagKeyboard) {
      const chips = input.closest('.onb-tag-field').querySelectorAll('[data-onb-remove]');
      const last = chips[chips.length - 1];
      if (!last) return;
      event.preventDefault();
      const wasOpen = menu?.input === input;
      last.click();
      if (wasOpen) show(input);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (menu?.input !== input) show(input);
      else if (event.key === 'ArrowDown') highlight(menu.selected + 1);
      else highlight(menu.selected < 0 ? menu.rendered - 1 : menu.selected - 1);
    } else if (event.key === 'Enter' && menu) {
      event.preventDefault();
      if (menu.selected >= 0) choose(menu.selected);
      else if (menu.enterDefault) choose(menu.rows.indexOf(menu.enterDefault));
      else if (menu.rows.length === 1 && menu.rows[0][0] === null) choose(0);
    }
  });
  window.addEventListener('resize', fitMenu);
  window.visualViewport?.addEventListener('resize', fitMenu);
  window.visualViewport?.addEventListener('scroll', fitMenu);
  return { close, show };
}

export function attachOnboardingSelect(root) {
  let menu = null;

  function close() {
    if (!menu) return;
    menu.trigger.setAttribute('aria-expanded', 'false');
    menu.trigger.removeAttribute('aria-activedescendant');
    menu.list.hidden = true;
    menu = null;
  }

  function highlight(index) {
    menu.index = (index + menu.options.length) % menu.options.length;
    const option = menu.options[menu.index];
    for (const item of menu.options) item.toggleAttribute('data-highlighted', item === option);
    menu.trigger.setAttribute('aria-activedescendant', option.id);
    const listBounds = menu.list.getBoundingClientRect();
    const bounds = option.getBoundingClientRect();
    if (bounds.top < listBounds.top) menu.list.scrollTop += bounds.top - listBounds.top;
    else if (bounds.bottom > listBounds.bottom) menu.list.scrollTop += bounds.bottom - listBounds.bottom;
  }

  function open(trigger, fromEnd = false) {
    close();
    const field = trigger.closest('[data-onb-select]');
    const list = field.querySelector('[role=listbox]');
    const options = [...list.querySelectorAll('[role=option]')];
    if (!options.length) return;
    menu = { trigger, field, list, options, index: 0 };
    trigger.setAttribute('aria-expanded', 'true');
    list.hidden = false;
    list.scrollTop = 0;
    list.style.removeProperty('transform');
    const excess = list.getBoundingClientRect().bottom - window.innerHeight + 10;
    if (excess > 0) list.style.transform = 'translateY(-' + excess + 'px)';
    const selected = options.findIndex(option => option.getAttribute('aria-selected') === 'true');
    highlight(selected < 0 ? (fromEnd ? options.length - 1 : 0) : selected);
  }

  function choose(option) {
    const { field, trigger, options } = menu;
    const input = field.querySelector('[data-onb-field]');
    close();
    trigger.querySelector('[data-onb-select-value]').textContent = option.textContent;
    trigger.removeAttribute('data-placeholder');
    for (const item of options) item.setAttribute('aria-selected', String(item === option));
    input.value = option.dataset.onbValue;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  root.addEventListener('click', event => {
    const trigger = event.target.closest('[data-onb-select-trigger]');
    if (trigger) {
      if (menu?.trigger === trigger) close();
      else open(trigger);
      return;
    }
    const option = event.target.closest('[data-onb-value]');
    if (option && menu?.list.contains(option)) choose(option);
    else close();
  });
  root.addEventListener('mousedown', event => {
    if (event.button === 0 && menu?.list.contains(event.target)) event.preventDefault();
  });
  root.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const option = event.target.closest('[data-onb-value]');
    if (menu?.list.contains(option)) highlight(menu.options.indexOf(option));
  });
  root.addEventListener('focusout', event => {
    if (event.target === menu?.trigger) close();
  });
  root.addEventListener('keydown', event => {
    const trigger = event.target.closest('[data-onb-select-trigger]');
    if (!trigger) return;
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (menu?.trigger === trigger) highlight(menu.index + (key === 'ArrowDown' ? 1 : -1));
      else open(trigger, key === 'ArrowUp');
    } else if (menu?.trigger === trigger && ['Home', 'End', 'Enter', ' ', 'Escape'].includes(key)) {
      event.preventDefault();
      if (key === 'Home' || key === 'End') highlight(key === 'Home' ? 0 : menu.options.length - 1);
      else if (key === 'Escape') close();
      else choose(menu.options[menu.index]);
    }
  });
  return close;
}
