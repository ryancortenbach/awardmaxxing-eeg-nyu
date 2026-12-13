const kind = location.hash === '#fill' ? 'fill' : 'discover';
const main = document.querySelector('main');
const status = document.querySelector('footer');
const button = document.querySelector('button');
const message = (title,detail,caption,action) => {
  main.querySelector('iframe')?.remove();
  document.querySelector('h1').textContent = title;
  document.querySelector('p').textContent = detail;
  button.hidden = !caption;
  button.textContent = caption || '';
  button.onclick = action || null;
};
const send = async (path,body) => {
  const response = await fetch('/eeg/'+path,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  if (!response.ok) throw Error(response.status === 429 ? 'Wait ten seconds before starting another session.' :
    response.status === 403 ? 'Open this window from the unlocked dashboard.' :
    response.status === 409 ? 'This session is no longer available. Close this window and try again.' :
    'The live source could not be verified. Please try again.');
  return response.json();
};
const closeView = () => { window.opener?.focus(); window.close(); };
function failure(error) {
  status.textContent = 'Session stopped';
  message('Unable to finish',error.message,'Return to dashboard',closeView);
}
async function run() {
  const {ticket,watchUrl} = await send('browser',{kind});
  const frame = document.createElement('iframe');
  frame.referrerPolicy = 'no-referrer';
  frame.title = 'Live String Browser';
  frame.src = watchUrl;
  const ready = new Promise(resolve => frame.addEventListener('load',resolve,{once:true}));
  main.append(frame);
  status.textContent = kind === 'fill' ? 'Sample student · Form preview only · Sponsor submission disabled' :
    'Reading College Prep Corner on Facebook and checking the linked sponsor page…';
  await Promise.race([ready,new Promise(resolve => setTimeout(resolve,3500))]);
  if (kind === 'fill') {
    const {fields} = await send('fill',{ticket});
    status.textContent = 'Rehearsal only · No information is sent to RevPart';
    message('RevPart application prepared',fields+' fields filled for Jordan Reid. Ready for the AwardMaxxing test inbox.',
      'Submit rehearsal',async () => {
        button.disabled = true;
        try {
          const {receipt} = await send('rehearse',{ticket});
          window.opener?.postMessage({type:'rehearsal-saved'},location.origin);
          status.textContent = 'Practice receipt · '+receipt;
          message('Rehearsal submitted','Jordan Reid · RevPart 2027 STEM Scholarship',
            'Return to dashboard',closeView);
        } catch(error) { failure(error); }
        finally { button.disabled = false; }
      });
    return;
  }
  const {job} = await send('demo',{ticket});
  status.textContent = 'Checking the application deadline against the sponsor’s own text…';
  message('Reviewing RevPart’s scholarship','AI is extracting eligibility and the application deadline.');
  const result = await send('demo/research',{job});
  const award = result.awards[0];
  status.textContent = 'College Prep Corner · Facebook → RevPart → AwardMaxxing';
  message(award.name,award.proof,'Return to dashboard',closeView);
}
run().catch(failure);
