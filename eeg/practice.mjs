import { stringBrowser } from './string-browser.mjs';

export const sample = { applicant: 'Alex Rivera', email: 'alex@example.test', award: 'Campus Service Award' };

export async function practice(origin, launch = stringBrowser) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(origin + '/eeg/practice', { timeout: 10000 });
    const receipt = await page.evaluate(async (origin, data) => {
      if (location.origin !== origin || location.pathname !== '/eeg/practice') return;
      const form = document.querySelector('form');
      if (!form || form.action !== origin + '/eeg/practice') return;
      for (const [key, value] of Object.entries(data)) form.elements.namedItem(key).value = value;
      if (!form.checkValidity()) return;
      const response = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)) });
      if (response.ok) return (await response.json()).receipt;
    }, origin, sample);
    if (!/^EEG-[A-F0-9]{10}$/.test(receipt)) throw new Error('No practice receipt.');
    return receipt;
  } finally { await browser.close(); }
}
