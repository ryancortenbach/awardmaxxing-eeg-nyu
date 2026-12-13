import { randomBytes } from 'node:crypto';
import { sponsor } from './roundup.mjs';
import { eligibility, awardAmountLabel } from '../public/catalog.mjs';
import { deadlineDateKey } from '../public/deadline-calendar.mjs';

const profile = { name:'Jordan Reid', email:'jordan@example.test', school:'Northbridge University', gpa:'3.8',
  country:'United States', level:'Undergraduate', field:'Computer Science', fields:['Computer Science'],
  residenceState:'',residenceCounty:'',studyState:'',studyProvince:'',studyCounty:'',experience:'',goals:'',
  plannedSchools:[], scholarshipsWon:0 };
const facts = { city:'New York', state:'NY', year_in_school:'College sophomore', enrolled_in_college:'Yes' };
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const denied = () => json({error:'This action is unavailable in the hackathon preview.'},403);

export const options = [
  {id:'weekly', name:'Weekly', cents:999, period:'week', label:'$9.99 for one week', sandbox:true},
  {id:'semester', name:'Semester', cents:3999, period:'4 months', label:'$39.99 for four months', sandbox:true},
];

// The sponsor listing is shared by every preview session, including first visits.
// Acquisition is recorded separately. Loading a dashboard never launches a browser.
export const revPart = {
  id:'roundup-revpart', name:'RevPart 2027 STEM Scholarship', sourceName:'RevPart',
  sourceUrl:sponsor, sourceVerifiedAt:'2026-12-12', deadline:'2026-12-31',
  amount:2500, currency:'USD', country:'United States', levels:['Undergraduate','Graduate'],
  description:'RevPart awards $2,500 to a student pursuing a STEM degree at an accredited U.S. college. Two runners-up receive $500 each.',
  conditions:['Attend or plan to attend an accredited U.S. college.', 'Pursue a career in a STEM field.'],
  directions:'Introduce yourself and explain why you should receive the scholarship in fewer than ten sentences.',
  tags:['STEM','Undergraduate','Graduate'],
};

export function originalCatalog(records, now = new Date()) {
  const today = deadlineDateKey(now,'America/New_York');
  return [revPart,...records.filter(a => a.id !== revPart.id && a.sourceUrl !== sponsor && a.levels && !a.discoveryStale)]
    .filter(a => a.deadlineAt ? Date.parse(a.deadlineAt)>+now : !a.deadline || a.deadline>=today);
}

export function matches(catalog, answers = {}) {
  const student = {...profile};
  for (const [key,value] of Object.entries({level:answers.level,gpa:answers.gpa,field:answers.major,
    country:answers.studyCountry,school:answers.school})) {
    if (typeof value === 'string' && value.length) student[key] = value.slice(0,120);
  }
  student.fields=[student.field];
  const items = catalog.map(a => ({a,m:eligibility(a,student,answers.grade?{year_in_school:answers.grade}:facts)}))
    .filter(({m})=>m.qualifies).sort((a,b)=>b.m.score-a.m.score)
    .map(({a,m})=>({id:a.id,name:a.name,amount:awardAmountLabel(a),deadline:a.deadline,
      score:m.score,applicationUrl:a.sourceUrl,matchReasons:m.matchReasons || [],draftAvailable:false}));
  return {count:items.length,total:catalog.length,top:items.slice(0,5),items,worth:0,funding:{},analysisTips:[]};
}

// The public preview never connects to the production identity or mail service.
export async function siteRequest(request, records, store, sid, active) {
  const {pathname:path} = new URL(request.url);
  const method=request.method;
  const get = key => store.get(key+'/'+sid,{type:'json'});
  const save = (key,value) => store.setJSON(key+'/'+sid,value);
  if (path==='/auth/me') return json({plan:{active}});
  if (path==='/auth/logout') return new Response('{}',{headers:{'Content-Type':'application/json',
    'Set-Cookie':'__Host-eeg=; Max-Age=0; HttpOnly; Secure; SameSite=Lax; Path=/'}});
  if (path==='/auth/matches' && method==='POST') {
    const {answers,offset}=await request.json();
    const result=matches(originalCatalog(records),answers || {});
    const start=Number.isSafeInteger(offset)?offset:0;
    if (start<0) return denied();
    return json({...result,items:result.items.slice(start,start+20),next:result.count>start+20?start+20:null});
  }
  if (path==='/auth/onboarding/progress') return json({pending:false});
  if (path==='/auth/onboarding/complete') return json({next:active?'/dashboard':'/plans'});
  if (path==='/auth/onboarding/availability'||path==='/auth/onboarding/claim') return json({reserved:true,claimed:1,capacity:48});
  if (path==='/auth/onboarding/referral-preview') return json({valid:false});
  if (path==='/auth/email-code/request' && method==='POST') {
    const {email}=await request.json();
    if (typeof email!=='string'||!email.endsWith('.test')) return json({error:'Use a fictional .test address for this preview.'},400);
    const challenge=randomBytes(24).toString('base64url');
    await save('challenge',{challenge,ends:Date.now()+600000});
    return json({challenge,previewInbox:'/preview-inbox/'+challenge});
  }
  if (path.startsWith('/preview-inbox/')||path==='/auth/email-code/verify') {
    const session=await get('challenge');
    if (!session||session.ends<Date.now()) return denied();
    const code=String(parseInt(Buffer.from(session.challenge,'base64url').toString('hex').slice(0,8),16)%900000+100000);
    if (path==='/preview-inbox/'+session.challenge) return new Response('Preview code for this browser only: '+code,{headers:{'Cache-Control':'no-store'}});
    if (path!=='/auth/email-code/verify'||method!=='POST') return denied();
    const data=await request.json();
    if (data.challenge!==session.challenge||data.code!==code) return denied();
    await save('challenge',null);
    return json({ok:true,created:true,next:active?'/dashboard':'/plans',matches:matches(originalCatalog(records),data.answers || {})});
  }
  if (!path.startsWith('/api/')) return json({error:'Not found'},404);
  if (path==='/api/notifications') return json({notifications:[]});
  if (path==='/api/swipe-skips') return json({swipeSkips:[]});
  if (path==='/api/scholarship-activity') return json({counts:{},totals:{}});
  if (path==='/api/scholarship-listings') return json({listings:[],total:0,nextCursor:null});
  const catalog = originalCatalog(records);
  const rehearsal = active && path === '/api/state' ? await get('last-rehearsal') : null;
  const studentSubmissions = rehearsal ? [{ awardId:revPart.id, awardName:revPart.name,
    amount:revPart.amount, currency:revPart.currency, at:rehearsal.at, practice:true,
    reference:rehearsal.reference }] : [];
  const bookmarks=(await get('bookmarks')) || [];
  if (path==='/api/state' && method==='GET') return json({
    profile,applyFacts:facts,catalog,bookmarks,document:'',documents:{resume:'',transcript:'',enrollment:''},
    receipts:[],scholarshipWins:[],swipeSkips:[],notifications:[],statementReviews:[],applicationStarts:[],
    workingApplications:[],studentSubmissions,externalApplications:[],externalApplicationsInProgress:[],
    archivedApplicationDeadlines:{},applicationOutcomes:[],delegatedAwards:[],draftingEnabled:false,
    autoApply:{},applyAccounts:[],applySubmissions:[],applyMail:{connected:false,awards:{}},
    eeg:{active,awardId:revPart.id},
  });
  if (path==='/api/saved-scholarships') return json({bookmarks});
  if (path.startsWith('/api/saved-scholarships/') && method==='PUT') {
    const id=path.split('/')[3];
    const award=catalog.find(a=>a.id===id);
    if (!award) return denied();
    const bookmark=(await request.json()).saved?{id,available:true,awardId:id,name:award.name,deadline:award.deadline,savedAt:new Date().toISOString()}:null;
    await save('bookmarks',[bookmark,...bookmarks.filter(b=>b.id!==id)].filter(Boolean));
    return json({bookmark});
  }
  return json({error:'Not available for test profiles.'},404);
}
