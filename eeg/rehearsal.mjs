import { sponsor } from './roundup.mjs';

// Only these fixed, fictional values can enter the watchable form.
export const sampleEntry = Object.freeze({
  tky7w:'Jordan',o752y:'Reid',hht4q:'jordan@example.test','5rb9j':'2125550142',
  '5o6f9_line1':'100 Example Street','5o6f9_city':'New York','5o6f9_state':'New York','5o6f9_zip':'10027',
  lg15c:'Currently In College','4mb9o':'Sophomore',chf2k:'Northbridge University',d3t6p:'Computer Science',
  '9md4l':'I study computer science at Northbridge University. I am building accessible study tools for classmates who need course materials in different formats.',
  i93hp_line1:'1 University Way',i93hp_city:'New York',i93hp_state:'New York',i93hp_zip:'10027',
});

export async function rehearse(launch) {
  const browser = await launch();
  try {
    const page = await browser.newPage();
    await page.goto(sponsor,{timeout:14000});
    // Disable all outbound page requests before entering even sample data.
    await page.send('Network.enable');
    await page.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    const count = await page.evaluate(async (target, data) => {
      if (location.href !== target) return 0;
      const form = document.getElementById('field_tky7w')?.form;
      if (!form) return 0;
      form.addEventListener('submit', event => { event.preventDefault(); event.stopImmediatePropagation(); },true);
      const pause = ms => new Promise(r => setTimeout(r,ms));
      const entries = Object.entries(data);
      for (const [id,value] of entries) {
        const node = document.getElementById('field_'+id);
        if (node?.form !== form || !node.getClientRects().length) return 0;
        if (['tky7w','lg15c','9md4l','i93hp_line1'].includes(id)) {
          node.scrollIntoView({behavior:'smooth',block:'center'});
          await pause(650);
        }
        node.focus({preventScroll:true});
        node.value=value;
        node.dispatchEvent(new Event('input',{bubbles:true}));
        node.dispatchEvent(new Event('change',{bubbles:true}));
        await pause(310);
      }
      return entries.filter(([id,value]) => document.getElementById('field_'+id)?.value === value).length;
    },sponsor,sampleEntry);
    if (count !== Object.keys(sampleEntry).length) throw Error('Sponsor form changed.');
    await new Promise(resolve => setTimeout(resolve,1800));
    return count;
  } finally { await browser.close(); }
}
