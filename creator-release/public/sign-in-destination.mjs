import { scholarshipFit, smallEntryPool } from './catalog.mjs';

const localOrigin = 'https://awardmaxxing.com';
export const listingReportRoute = '/dashboard/tools/listing-report';
const dashboardPages = new Set(['/dashboard', '/dashboard/search', '/dashboard/matches', '/dashboard/swipe',
  '/dashboard/applications', '/dashboard/saved', '/dashboard/profile', '/dashboard/notifications',
  '/dashboard/discounts', '/dashboard/creator', '/dashboard/tools/financial-aid', '/dashboard/tools/counselor-search',
  '/dashboard/tools/application-preparation']);
const searchFields = new Set(['application', 'q', 'country', 'sort', 'min', 'education', 'field', 'view', 'date']);
const searchDeadlines = new Set(['open', 'today', 'week', 'closed']);
const searchCriteria = new Set(['local', 'merit', 'need', 'first-generation', 'military', 'essay-contest',
  'no-essay', 'published-count', smallEntryPool.criterion, 'local-to-me', 'my-education', 'my-schools']);
const applicationFields = new Set(['workspace', 'q', 'tab', 'status']);
export const isCheckoutSession = id => typeof id === 'string' && id === id.trim() && /^cs_(?:test|live)_[a-zA-Z0-9_]{1,160}$/.test(id);
export const webPlan = value => ['weekly', 'semester'].includes(value) ? value : '';
export const scholarshipId = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,150}$/.test(value) ? value : '';
export const scholarshipReviewPath = id => '/dashboard/search?application=' + encodeURIComponent(id);
export const scholarshipWorkspacePath = id => '/dashboard/applications?workspace=' + encodeURIComponent(id);
export const listingReportPath = id => listingReportRoute + '?award=' + encodeURIComponent(id);
export const essayIntent = value => value === 'essay' ? value : '';

export function onboardingEntryPath({ plan, award, intent, resume = false } = {}) {
  const params = new URLSearchParams();
  if (resume) params.set('continue', '1');
  if (webPlan(plan)) params.set('plan', plan);
  if (scholarshipId(award)) {
    params.set('award', award);
    if (essayIntent(intent)) params.set('intent', intent);
  }
  return '/onboarding' + (params.size ? '?' + params : '');
}

export function scholarshipOnboardingPath(destination) {
  const workspace = destination?.startsWith('/dashboard/applications?');
  const prefix = workspace ? '/dashboard/applications?' : '/dashboard/search?';
  const ids = destination?.startsWith(prefix)
    ? new URLSearchParams(destination.slice(prefix.length)).getAll(workspace ? 'workspace' : 'application') : [];
  const id = ids.length === 1 ? scholarshipId(ids[0]) : '';
  return onboardingEntryPath({ award: id, intent: workspace ? 'essay' : '' });
}

export function onboardingFromDestination(destination) {
  const next = signInDestination(destination);
  const plan = next?.startsWith('/plans?') ? selectedWebPlan(new URL(next, localOrigin).searchParams) : '';
  return plan ? '/onboarding?plan=' + plan : scholarshipOnboardingPath(next);
}

export function selectedWebPlan(params) {
  const choices = params.getAll('plan');
  return choices.length === 1 ? webPlan(choices[0]) : '';
}

function dashboardDestination(url, inheritedHash) {
  const route = url.pathname.replace(/\/$/, '');
  const calendar = route === '/dashboard/calendar';
  const path = calendar ? '/dashboard/search' : route;
  if (!dashboardPages.has(path)) return null;
  const params = new URLSearchParams();
  const hash = url.hash || inheritedHash;
  let anchor = '';
  if (path === '/dashboard/search' || path === '/dashboard/applications') {
    const searching = path === '/dashboard/search';
    const fields = searching ? searchFields : applicationFields;
    const awardField = searching ? 'application' : 'workspace';
    const ids = url.searchParams.getAll(awardField);
    if (ids.length && (ids.length !== 1 || !scholarshipId(ids[0]))) return null;
    for (const [key, value] of url.searchParams) {
      if (fields.has(key)) params.append(key, key === 'q' ? value.slice(0, 120) : value);
    }
    if (searching) {
      const deadline = url.searchParams.get('deadline');
      if (searchDeadlines.has(deadline)) params.set('deadline', deadline);
      const preparation = url.searchParams.get('prep');
      if (['entry', 'materials'].includes(preparation)) params.set('prep', preparation);
      const fit = scholarshipFit(url.searchParams.get('fit'));
      if (fit !== 'any') params.set('fit', fit);
      const criteria = new Set(url.searchParams.getAll('criteria').map(value => value.trim()));
      for (const criterion of criteria) {
        if (searchCriteria.has(criterion)) params.append('criteria', criterion);
      }
    }
    if (calendar) params.set('view', 'calendar');
    if (!searching && /^#application-[a-z0-9][a-z0-9_-]{0,150}$/.test(hash)) anchor = hash;
  } else if (path === '/dashboard/profile') {
    const section = url.searchParams.get('section');
    if (['application', 'writing'].includes(section)) params.set('section', section);
    if (section === 'application' && hash === '#profileDocuments') anchor = hash;
  } else if (path === '/dashboard/discounts') {
    const schools = url.searchParams.getAll('school');
    if (schools.length === 1 && ['high-school', 'college'].includes(schools[0])) params.set('school', schools[0]);
  }
  return path + (params.size ? '?' + params : '') + anchor;
}

export function signInDestination(value, inheritedHash = '') {
  if (typeof value !== 'string' || value.length > 2000 || !value.startsWith('/')) return null;
  let url;
  try { url = new URL(value, localOrigin); } catch { return null; }
  if (url.origin !== localOrigin || !/^\/(?![\\/])/.test(value)) return null;

  const { pathname, searchParams } = url;
  if (pathname === '/creators' || pathname === '/creators/posts') {
    const creators = searchParams.getAll('creator');
    return creators.length === 1 && /^[a-f0-9-]{36}$/.test(creators[0]) ? pathname + '?creator=' + creators[0] +
      (searchParams.get('as')==='creator'?'&as=creator':'') : pathname;
  }
  if (['/creators/directory','/creators/team','/creators/programs','/creators/payouts','/creators/ads','/creators/developers'].includes(pathname)) return pathname;
  if (/^\/creators\/payouts\/20\d{2}-(?:0[1-9]|1[0-2])$/.test(pathname)) return pathname;
  if (/^\/creators\/(?:programs\/)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(pathname)) return pathname;
  if (pathname === listingReportRoute) {
    const awards = searchParams.getAll('award');
    return awards.length === 1 && scholarshipId(awards[0]) ? listingReportPath(awards[0]) : null;
  }
  if (pathname === '/billing/done') {
    const sessions = searchParams.getAll('session_id');
    return sessions.length === 1 && isCheckoutSession(sessions[0]) ? pathname + '?session_id=' + encodeURIComponent(sessions[0]) : null;
  }
  if (pathname === '/plans') {
    const params = new URLSearchParams();
    const plan = selectedWebPlan(searchParams);
    if (plan) params.set('plan', plan);
    if (params.has('plan') && searchParams.get('checkout') === 'cancelled') params.set('checkout', 'cancelled');
    return pathname + (params.size ? '?' + params : '');
  }
  if (/^\/billing\/preview\/[\w-]{32}$/.test(pathname)) return pathname;
  if (/^\/dashboard(?:\/|$)/.test(pathname)) return dashboardDestination(url, inheritedHash);
  return null;
}

export function withSignInDestination(path, value) {
  const destination = signInDestination(value);
  return destination ? path + (path.includes('?') ? '&' : '?') + 'next=' + encodeURIComponent(destination) : path;
}
