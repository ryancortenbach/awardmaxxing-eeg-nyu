import { createHash, randomUUID } from 'node:crypto';
import { compensationDate, monthBounds, normalizeCompensation, openCreatorPayouts } from './creator-payouts.mjs';
import { copyState } from './public/creator-post-list.mjs';

export const creatorStaffPages = new Map([
  ['/creators/directory', 'Creators'],
  ['/creators/team', 'Team'],
  ['/creators/programs', 'Programs'],
  ['/creators/payouts', 'Payouts'],
  ['/creators/ads', 'Ads'],
  ['/creators/developers', 'Developers'],
]);

const teamRoles = new Set(['admin', 'manager', 'performance']);
const programListPageSize = 25;
const noAccess = 'Workspace access is required.';
const validEmail = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const clean = (value, maximum) => typeof value === 'string' ? value.trim().slice(0, maximum) : '';
const toEmail = value => clean(value, 255).toLowerCase();
const emailDigest = value => createHash('sha256').update(value).digest('hex');
const isStaff = role => role === 'admin' || role === 'manager';
export const creatorMetricsKnown = state => state.posts.length>0 ||
  state.accounts.some(account=>Number.isFinite(account.posts) || Number.isFinite(account.views));

export const creatorPayoutMonth = path => {
  const match = /^\/creators\/payouts\/(20\d{2}-(?:0[1-9]|1[0-2]))$/.exec(path);
  return match?.[1] ?? '';
};

export const creatorProfileId = path => /^\/creators\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(path)?.[1] ?? '';
export const creatorProgramId = path => /^\/creators\/programs\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(path)?.[1] ?? '';
export const creatorPayoutAlias = path => /^\/creators\/payouts\/creators\/[^/]+$/.test(path);

export function creatorPageAllowed(viewer, path) {
  if (!viewer) return false;
  if (path === '/creators/team' || path === '/creators/developers') return viewer.role === 'admin';
  if (path === '/creators/ads') return Boolean(viewer.ads);
  if (path === '/creators/payouts') return isStaff(viewer.role) || viewer.role==='creator';
  if (creatorStaffPages.has(path) || creatorPayoutMonth(path) || creatorProfileId(path) || creatorProgramId(path) || creatorPayoutAlias(path)) return isStaff(viewer.role);
  return isStaff(viewer.role) || viewer.role === 'creator';
}

export function initializeCreatorWorkspace(db, transaction, clock = Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS creator_workspace_team (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      role TEXT NOT NULL, ads INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS creator_workspace_programs (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, currency TEXT NOT NULL, plan TEXT,
      is_default INTEGER NOT NULL DEFAULT 0, archived_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS creator_workspace_one_default ON creator_workspace_programs(is_default)
      WHERE is_default = 1;
    CREATE TABLE IF NOT EXISTS creator_workspace_creators (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      program_id TEXT REFERENCES creator_workspace_programs(id), joined_at TEXT NOT NULL, archived_at TEXT
    );
    CREATE TABLE IF NOT EXISTS creator_workspace_assignments (
      member_id TEXT NOT NULL REFERENCES creator_workspace_team(id) ON DELETE CASCADE,
      creator_id TEXT NOT NULL REFERENCES creator_workspace_creators(id) ON DELETE CASCADE,
      PRIMARY KEY (member_id, creator_id)
    );
    CREATE TABLE IF NOT EXISTS creator_workspace_manager_hidden (
      member_id TEXT NOT NULL, creator_id TEXT NOT NULL,
      PRIMARY KEY(member_id,creator_id),
      FOREIGN KEY(member_id,creator_id) REFERENCES creator_workspace_assignments(member_id,creator_id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS creator_workspace_removed_creators (
      id TEXT PRIMARY KEY, previous_owner TEXT NOT NULL, email_digest TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS creator_workspace_removed_owner ON creator_workspace_removed_creators(previous_owner);
    CREATE INDEX IF NOT EXISTS creator_workspace_removed_email ON creator_workspace_removed_creators(email_digest);
  `);
  const payouts = openCreatorPayouts(db,clock);
  const team = db.prepare('SELECT * FROM creator_workspace_team ORDER BY name COLLATE NOCASE');
  const teamRow = db.prepare('SELECT * FROM creator_workspace_team WHERE id=?');
  const teamByEmail = db.prepare('SELECT * FROM creator_workspace_team WHERE email=?');
  const addTeam = db.prepare('INSERT INTO creator_workspace_team(id,email,name,role,ads) VALUES (?,?,?,?,?)');
  const updateTeam = db.prepare('UPDATE creator_workspace_team SET email=?, name=?, role=?, ads=? WHERE id=?');
  const deleteTeam = db.prepare('DELETE FROM creator_workspace_team WHERE id=?');
  const assignments = db.prepare('SELECT creator_id FROM creator_workspace_assignments WHERE member_id=?');
  const removeGrant = db.prepare('DELETE FROM creator_workspace_assignments WHERE member_id=? AND creator_id=?');
  const assign = db.prepare('INSERT OR IGNORE INTO creator_workspace_assignments(member_id,creator_id) VALUES (?,?)');
  const managerAssignments = `FROM creator_workspace_assignments a LEFT JOIN creator_workspace_manager_hidden h USING(member_id,creator_id)`;
  const selectedAssignments = db.prepare(`SELECT a.creator_id ${managerAssignments} WHERE a.member_id=? AND h.creator_id IS NULL`);
  const selectedAssignment = db.prepare(`SELECT 1 ${managerAssignments} WHERE a.member_id=? AND a.creator_id=? AND h.creator_id IS NULL`);
  const managerChoices = db.prepare(`SELECT c.id,c.name,c.email,c.archived_at AS archivedAt,h.creator_id IS NULL AS selected
    ${managerAssignments} JOIN creator_workspace_creators c ON c.id=a.creator_id
    WHERE a.member_id=? ORDER BY c.name COLLATE NOCASE,c.id`);
  const clearHidden = db.prepare('DELETE FROM creator_workspace_manager_hidden WHERE member_id=?');
  const hideCreator = db.prepare('INSERT INTO creator_workspace_manager_hidden VALUES (?,?)');
  const programs = db.prepare('SELECT * FROM creator_workspace_programs ORDER BY is_default DESC, name COLLATE NOCASE, id');
  const activePrograms = db.prepare(`SELECT * FROM creator_workspace_programs WHERE archived_at IS NULL
    ORDER BY is_default DESC, name COLLATE NOCASE, id LIMIT ? OFFSET ?`);
  const programRow = db.prepare('SELECT * FROM creator_workspace_programs WHERE id=?');
  const newProgram = db.prepare('INSERT INTO creator_workspace_programs(id,name,currency,plan) VALUES (?,?,?,?)');
  const editProgram = db.prepare('UPDATE creator_workspace_programs SET name=?, currency=?, plan=? WHERE id=?');
  const clearDefault = db.prepare('UPDATE creator_workspace_programs SET is_default=0 WHERE is_default=1');
  const markDefault = db.prepare('UPDATE creator_workspace_programs SET is_default=1 WHERE id=?');
  const archiveProgram = db.prepare('UPDATE creator_workspace_programs SET archived_at=?, is_default=0 WHERE id=?');
  const defaultProgram = db.prepare('SELECT id FROM creator_workspace_programs WHERE is_default=1 AND archived_at IS NULL');
  const creators = db.prepare('SELECT * FROM creator_workspace_creators ORDER BY joined_at DESC, name COLLATE NOCASE');
  const creatorRow = db.prepare('SELECT * FROM creator_workspace_creators WHERE id=?');
  const creatorByEmail = db.prepare('SELECT * FROM creator_workspace_creators WHERE email=?');
  const nativeCreator = db.prepare('SELECT 1 FROM creator_workspace_creators WHERE owner=?');
  const addCreator = db.prepare('INSERT INTO creator_workspace_creators(id,owner,email,name,program_id,joined_at) VALUES (?,?,?,?,?,?)');
  const editCreator = db.prepare('UPDATE creator_workspace_creators SET name=?, program_id=? WHERE id=?');
  const editCreatorEmail = db.prepare('UPDATE creator_workspace_creators SET email=? WHERE id=?');
  const archiveCreator = db.prepare('UPDATE creator_workspace_creators SET archived_at=? WHERE id=?');
  const deleteCreator = db.prepare('DELETE FROM creator_workspace_creators WHERE id=?');
  const recordCreatorRemoval = db.prepare('INSERT INTO creator_workspace_removed_creators VALUES (?,?,?)');
  const removedCreator = db.prepare('SELECT id,id AS owner FROM creator_workspace_removed_creators WHERE id=?');
  const removedCreators = db.prepare('SELECT id,id AS owner FROM creator_workspace_removed_creators');
  const revokedCreator = db.prepare('SELECT 1 FROM creator_workspace_removed_creators WHERE previous_owner=? OR email_digest=? LIMIT 1');
  const membership = (row, role, account) => ({
    role, id: row?.id ?? account.id, name: row?.name, owner: account.id,
    ads: role === 'admin' || role === 'performance' || Boolean(row?.ads),
  });
  const creatorViewer = account => {
    const creator = account?.verified_at ? creatorByEmail.get(toEmail(account.email)) : null;
    return creator && !creator.archived_at ? {role:'creator',id:creator.id,name:creator.name,owner:creator.owner,ads:false} : null;
  };
  const canAccessCreator = (viewer,id) => viewer.role==='admin' || Boolean(selectedAssignment.get(viewer.id,id));
  const visibleCreators = viewer => {
    if (!isStaff(viewer?.role)) return [];
    if (viewer.role==='admin') return creators.all();
    const assigned=new Set(selectedAssignments.all(viewer.id).map(row=>row.creator_id));
    return creators.all().filter(row=>assigned.has(row.id));
  };
  const currentProgram = (row,at) => row.archived_at ? row.program_id : payouts.activeAssignment(row.id,at)?.programId ?? null;
  const entry = (row, at = clock()) => ({id:row.id,name:row.name,email:row.email,owner:row.owner,
    programId:currentProgram(row,at),joinedAt:row.joined_at,archivedAt:row.archived_at});
  const activeCreators = viewer => visibleCreators(viewer).filter(row=>!row.archived_at).map(row=>entry(row));
  const postOwnerForStaff = (viewer,id) => {
    if (!isStaff(viewer?.role) || !canAccessCreator(viewer,id)) return null;
    const creator = creatorRow.get(id);
    return creator ? entry(creator) : viewer.role==='admin' ? removedCreator.get(id) : null;
  };
  const effectiveTime = (date,now) => {
    if (!date) return now;
    const time = compensationDate(date);
    if (time === null || time < compensationDate(new Date(now).toISOString().slice(0,10))) return null;
    return Math.max(time,now);
  };
  const terms = row => row ? {currency:row.currency,plan:normalizeCompensation(JSON.parse(row.terms)),effectiveAt:row.effectiveAt} : null;
  function ownCreator(viewer) {
    if (viewer?.role!=='creator') return null;
    const row=creatorRow.get(viewer.id);
    return row && !row.archived_at && row.owner===viewer.owner ? row : null;
  }

  function programSummary(row, now, creatorCount) {
    const active = payouts.activeTerms(row.id,now);
    const version = row.archived_at && !JSON.parse(active?.terms ?? 'null')
      ? payouts.versions(row.id).findLast(item=>JSON.parse(item.terms)) : active;
    return {id:row.id,name:row.name,currency:version?.currency ?? row.currency,plan:terms(version)?.plan ?? null,
      isDefault:Boolean(row.is_default),archivedAt:row.archived_at,creatorCount};
  }

  return {
    ownCreator,
    impersonationTarget(viewer,email) {
      if (viewer?.role!=='admin') return null;
      const address=toEmail(email);
      if (!validEmail(address)) return null;
      const row=creatorByEmail.get(address);
      return row && !row.archived_at ? {id:row.id} : null;
    },
    managerPool(viewer) {
      if (viewer?.role!=='manager' || teamRow.get(viewer.id)?.role!=='manager') return null;
      const choices = managerChoices.all(viewer.id);
      return {
        creators:choices.map(({id,name,email,archivedAt})=>({id,name,email,archivedAt})),
        selectedIds:choices.filter(row=>row.selected).map(row=>row.id),
      };
    },
    closePreviousPayoutMonth(stateForOwner,evidenceForOwner) {
      const now = clock();
      const prior = new Date(now);
      prior.setUTCMonth(prior.getUTCMonth() - 1,1);
      return transaction(() => payouts.close(creators.all(),prior.toISOString().slice(0,7),now,stateForOwner,evidenceForOwner));
    },
    payouts(viewer,month,stateForOwner,evidenceForOwner,summaryOnly,linkedAccounts) {
      if (!isStaff(viewer?.role)) return null;
      if (month && !monthBounds(month)) return null;
      const scoped = visibleCreators(viewer);
      const now=clock();
      const result = payouts.list(scoped,month,now,stateForOwner,evidenceForOwner,summaryOnly);
      result.hasConfiguredPrograms=programs.all().some(program=>!program.archived_at && terms(payouts.activeTerms(program.id,now))?.plan);
      if (result.detail && summaryOnly) {
        const creatorsById = new Map(scoped.map(creator=>[creator.id,creator]));
        result.detail.creators = result.detail.creators.map(row=>{
          const creator = creatorsById.get(row.creatorId);
          const avatar = creator ? linkedAccounts(creator.owner).find(account=>account.avatar)?.avatar ?? null : null;
          return {...row,creatorName:row.creatorName || creator?.name || 'Creator',creatorEmail:row.creatorEmail ?? creator?.email ?? null,avatar};
        });
      }
      return result;
    },
    unpaidReviews(viewer,month) {
      return viewer?.role === 'admin' && monthBounds(month) ? payouts.openReviews(month) : null;
    },
    postOwners(viewer) {
      const active = activeCreators(viewer);
      return viewer?.role==='admin' ? [...active,...removedCreators.all().map(row=>({...row,name:'Unassigned',detached:true}))] : active;
    },
    postOwnerForStaff,
    programChoices(currentId) {
      return programs.all().filter(row=>!row.archived_at || row.id===currentId).map(row=>({id:row.id,name:row.name}));
    },
    portfolioSpend(viewer) { return payouts.spend(visibleCreators(viewer)); },
    profilePayouts(viewer,id,state,evidenceForOwner,summaryOnly) {
      if (!isStaff(viewer?.role) || !canAccessCreator(viewer,id)) return null;
      const creator=creatorRow.get(id);
      return creator ? payouts.history(creator,clock(),state,evidenceForOwner,summaryOnly) : null;
    },
    payoutDetail(viewer,id,month,currency) {
      if (!isStaff(viewer?.role) || !canAccessCreator(viewer,id) || !creatorRow.get(id)) return undefined;
      return payouts.detail(id,month,currency);
    },
    ownPayouts(viewer,stateForOwner,evidenceForOwner) {
      const creator=ownCreator(viewer);
      if (!creator) return {rows:[],estimates:[],paid:[],unpaid:[],nextPayoutAt:null,lastPaidAt:null,programAssigned:false};
      const now=clock();
      const history=payouts.history(creator,now,stateForOwner(creator.owner),evidenceForOwner,true,{includeEstimates:true});
      return {...history,programAssigned:Boolean(currentProgram(creator,now))};
    },
    ownPayoutDetail(viewer,id,month,currency,stateForOwner,evidenceForOwner) {
      const creator=ownCreator(viewer);
      if (!creator || creator.id!==id) return undefined;
      return payouts.detail(creator.id,month,currency) ??
        payouts.estimate(creator,month,currency,clock(),stateForOwner,evidenceForOwner);
    },
    postPayoutEstimate(creator,post,state,evidenceForOwner) {
      return payouts.postEstimate(creator,post,clock(),state,evidenceForOwner);
    },
    creatorForStaff(viewer, id) {
      if (!isStaff(viewer?.role) || typeof id !== 'string' || !canAccessCreator(viewer,id)) return null;
      const row = creatorRow.get(id);
      return row && entry(row);
    },
    creatorViewer,
    viewer(account) {
      if (!account) return null;
      const email = toEmail(account.email);
      const staff = account.verified_at ? teamByEmail.get(email) : null;
      if (account.admin) return membership(staff, 'admin', account);
      if (staff) return membership(staff, staff.role, account);
      const creator = creatorViewer(account);
      if (creator || (account.verified_at && creatorByEmail.get(email))) return creator;
      return account.creator && !nativeCreator.get(account.id) && !revokedCreator.get(account.id,emailDigest(email)) ?
        membership(null, 'creator', account) : null;
    },
    programPage(viewer, offset) {
      const now = clock();
      const page = activePrograms.all(programListPageSize + 1, offset);
      const rows = page.slice(0,programListPageSize);
      const counts = new Map(rows.map(row=>[row.id,0]));
      for (const creator of visibleCreators(viewer)) {
        if (creator.archived_at) continue;
        const programId = currentProgram(creator,now);
        if (counts.has(programId)) counts.set(programId,counts.get(programId)+1);
      }
      return {programs:rows.map(row=>programSummary(row,now,counts.get(row.id))),pageSize:programListPageSize,
        next:page.length>programListPageSize ? offset+programListPageSize : null};
    },
    list(viewer, stateForOwner, requestedProgram) {
      const scoped = visibleCreators(viewer);
      const now = clock();
      const activityStart = new Date(now);
      activityStart.setUTCHours(0,0,0,0);
      activityStart.setUTCDate(activityStart.getUTCDate() - 6);
      const counts = new Map();
      const earnings = payouts.earnings(scoped,requestedProgram);
      const people = scoped.map(row => {
        const data = stateForOwner(row.owner);
        const programId = currentProgram(row,now);
        if (programId && !row.archived_at) counts.set(programId, (counts.get(programId) ?? 0) + 1);
        const currentPosts = data.posts.filter(post => post.status !== 'excluded');
        const metricsKnown = creatorMetricsKnown(data);
        const sevenDayPosts = metricsKnown ? currentPosts.filter(post=>{
          const published = Date.parse(post.publishedAt);
          return published>=+activityStart && published<=now;
        }).length : null;
        return {
          id:row.id, name:row.name, email:row.email, programId, joinedAt:row.joined_at, archivedAt:row.archived_at,
          accounts:data.accounts.map(({platform,handle,url,avatar,trackingPaused,discoveryPaused}) =>
            ({platform,handle,url,avatar,trackingPaused,discoveryPaused})),
          metricsKnown,sevenDayPosts,
          earnings:earnings.get(row.id), posts:currentPosts.length, views:currentPosts.reduce((total,post) =>
            total + post.copies.reduce((sum,copy) => sum + (copyState(copy,post)==='excluded' ? 0 : copy.views ?? 0),0),0),
        };
      });
      const summaries = programs.all().map(row=>programSummary(row,now,counts.get(row.id) ?? 0));
      const result = {
        creators:people, programs:summaries,
        team:viewer.role === 'admin' ? team.all().map(row => ({
          id:row.id, name:row.name, email:row.email, role:row.role, ads:Boolean(row.ads),
          creators:assignments.all(row.id).map(item => item.creator_id),
        })) : [],
      };
      if (!requestedProgram) return result;
      const program = summaries.find(row=>row.id === requestedProgram);
      if (!program) return null;
      const members = people.filter(row=>!row.archivedAt).flatMap(row => {
        const active = payouts.activeAssignment(row.id,now);
        if (row.programId === requestedProgram) return [{...row,effectiveAt:active.effectiveAt,scheduled:false}];
        const scheduled = payouts.assignments(row.id).find(item=>item.effectiveAt > now && item.programId === requestedProgram);
        return scheduled ? [{...row,effectiveAt:scheduled.effectiveAt,scheduled:true}] : [];
      });
      result.programDetail = {...program,members,versions:payouts.versions(program.id).map(terms),
        unresolvedPeriodCount:payouts.unresolvedPeriods(program.id),asOf:now};
      return result;
    },
    update(viewer,input,{existingOwner,validateAccounts,writeAccounts,stateForOwner,evidenceForOwner,suspendTracking,detachTracking}={}) {
      const { action, id } = input ?? {};
      if (!isStaff(viewer?.role)) return noAccess;
      if (id !== undefined && (typeof id !== 'string' || !id || id.length > 100)) return 'Choose an existing workspace record.';
      return transaction(() => {
        if (action==='saveManagerPool') {
          if (viewer.role!=='manager' || teamRow.get(viewer.id)?.role!=='manager') return noAccess;
          if (!Array.isArray(input.creators) || input.creators.some(id=>typeof id!=='string')) return 'Choose creators from your assignments.';
          const granted = new Set(assignments.all(viewer.id).map(row=>row.creator_id));
          const requested = new Set(input.creators);
          if ([...requested].some(id=>!granted.has(id))) return noAccess;
          clearHidden.run(viewer.id);
          for (const id of granted) if (!requested.has(id)) hideCreator.run(viewer.id,id);
          return null;
        }
        if (action === 'recordPayoutPayment') {
          if (viewer.role !== 'admin') return noAccess;
          return payouts.recordPayment(input,clock());
        }
        if (action === 'calculatePayoutMonth') {
          if (viewer.role !== 'admin') return noAccess;
          return payouts.close(visibleCreators(viewer),input.month,clock(),stateForOwner,evidenceForOwner);
        }
        if (action==='deleteCreator') {
          const original = id && canAccessCreator(viewer,id) ? creatorRow.get(id) : null;
          if (!original) return noAccess;
          if (input.confirmation!==original.name) return 'The creator’s name changed. Reopen the confirmation and try again.';
          if (payouts.hasHistory(id)) return 'Creators with payout history cannot be deleted.';
          recordCreatorRemoval.run(id,original.owner,emailDigest(original.email));
          detachTracking(original.owner,id);
          payouts.deleteEnrollments(id);
          deleteCreator.run(id);
          return null;
        }
        if (action === 'saveTeamMember' || action === 'removeTeamMember') {
          if (viewer.role !== 'admin') return noAccess;
          const original = id ? teamRow.get(id) : null;
          if (id && !original) return 'Team member not found.';
          if (id === viewer.id) return 'Ask another administrator to change your access.';
          if (action === 'removeTeamMember') {
            if (!original) return 'Team member not found.';
            deleteTeam.run(id);
            return null;
          }
          const name = clean(input.name, 120), email = toEmail(input.email);
          if (!name || !validEmail(email) || !teamRoles.has(input.role)) return 'Enter a name, email, and role.';
          const existing = teamByEmail.get(email);
          if (existing && existing.id !== id) return 'This email is already on the team.';
          if (creatorByEmail.get(email)) return 'This email already belongs to a creator.';
          const requested = new Set(input.role==='manager' && Array.isArray(input.creators) ? input.creators : []);
          if ([...requested].some(value=>typeof value!=='string' || !creatorRow.get(value))) return 'Choose existing creators.';
          const member = id ?? randomUUID();
          const ads = input.role === 'performance' || input.role === 'admin' || input.ads === true ? 1 : 0;
          if (original) updateTeam.run(email,name,input.role,ads,member);
          else addTeam.run(member,email,name,input.role,ads);
          for (const {creator_id:creatorId} of assignments.all(member)) {
            if (!requested.delete(creatorId)) removeGrant.run(member,creatorId);
          }
          for (const creatorId of requested) assign.run(member,creatorId);
          return null;
        }
        if (['addCreator','editCreator','archiveCreator','restoreCreator'].includes(action)) {
          const original = id ? creatorRow.get(id) : null;
          if (id && (!original || !canAccessCreator(viewer,id))) return noAccess;
          if (action === 'archiveCreator' || action === 'restoreCreator') {
            if (!original) return 'Creator not found.';
            const archive = action === 'archiveCreator';
            if (Boolean(original.archived_at) === archive) return null;
            const now = clock();
            const program = currentProgram(original,now);
            if (archive) {
              editCreator.run(original.name,program,id);
              payouts.cancelSchedule(id,now);
            }
            archiveCreator.run(archive ? new Date(now).toISOString() : null,id);
            payouts.enroll(id,archive || !program || programRow.get(program)?.archived_at ? null : program,now);
            if (archive) suspendTracking?.(original.owner);
            return null;
          }
          const name = action==='editCreator' && input.name===undefined ? original?.name : clean(input.name,120);
          const program = typeof input.programId === 'string' && input.programId ? programRow.get(input.programId) : null;
          if (!name || (input.programId && (!program || (program.archived_at && program.id !== original?.program_id)))) {
            return 'Enter a name and an active program.';
          }
          if (action === 'editCreator') {
            if (!original) return 'Creator not found.';
            const email = input.email === undefined ? original.email : toEmail(input.email);
            if (!validEmail(email)) return 'Enter a valid email.';
            if (email !== original.email && (creatorByEmail.get(email) || teamByEmail.get(email))) return 'This email is already in the workspace.';
            const now = clock();
            const current = currentProgram(original,now);
            const programChanged = input.programId!==undefined;
            if (programChanged && input.expectedProgramId!==undefined && input.expectedProgramId!==(current ?? '')) {
              return 'The creator’s program changed. Reopen the editor and try again.';
            }
            const programId = programChanged ? program?.id ?? null : current;
            const effectiveAt = programChanged ? effectiveTime(input.programStart,now) : now;
            if (effectiveAt === null) return 'Choose today or a future program start date.';
            if (original.archived_at && effectiveAt>now && programId!==current) return 'Reactivate this creator to schedule a program change.';
            editCreator.run(name,effectiveAt > now ? current : programId,id);
            if (email !== original.email) editCreatorEmail.run(email,id);
            if (programChanged && !original.archived_at && programId !== payouts.activeAssignment(id,effectiveAt)?.programId) {
              payouts.enroll(id,programId,effectiveAt);
            }
            return null;
          }
          const email = toEmail(input.email);
          if (!validEmail(email)) return 'Enter a valid email.';
          const staff = teamByEmail.get(email);
          const ownAdminProfile = viewer.role === 'admin' && staff?.role === 'admin' && staff.id === viewer.id;
          if (creatorByEmail.get(email) || (staff && !ownAdminProfile)) return 'This email is already in the workspace.';
          const accounts = validateAccounts(input.accounts);
          if (!accounts) return 'Enter a valid account for each platform.';
          const creator = randomUUID(), owner = existingOwner ?? creator;
          const programId = program?.id ?? defaultProgram.get()?.id ?? null;
          const now = clock();
          addCreator.run(creator,owner,email,name,programId,new Date(now).toISOString());
          if (programId) payouts.enroll(creator,programId,now);
          if (viewer.role === 'manager') assign.run(viewer.id,creator);
          const result = writeAccounts(owner,accounts);
          return typeof result==='string' ? result : null;
        }
        if (action === 'assignProgramCreators' || action === 'removeProgramCreator') {
          const program = id ? programRow.get(id) : null;
          if (!program || program.archived_at) return 'Choose an active program.';
          const requested = action === 'assignProgramCreators' ? input.creators : [input.creatorId];
          if (!Array.isArray(requested) || !requested.length || requested.length > 250 ||
              requested.some(value=>typeof value !== 'string' || !value || value.length > 100)) return 'Choose at least one creator.';
          const people = [...new Set(requested)].map(value=>creatorRow.get(value));
          if (people.some(row=>!row || row.archived_at || !canAccessCreator(viewer,row.id))) return noAccess;
          const now = clock();
          const effectiveAt = action === 'assignProgramCreators' && input.programStart ? effectiveTime(input.programStart,now) : now;
          if (effectiveAt === null) return 'Choose today or a future program start date.';
          if (action === 'removeProgramCreator') {
            const [person] = people;
            if (currentProgram(person,now) === id) payouts.enroll(person.id,null,now);
            for (const future of payouts.assignments(person.id).filter(row=>row.effectiveAt > now && row.programId === id)) {
              payouts.removeAssignment(person.id,future.effectiveAt);
            }
            return null;
          }
          for (const person of people) {
            if (payouts.activeAssignment(person.id,effectiveAt)?.programId !== id) payouts.enroll(person.id,id,effectiveAt);
          }
          return null;
        }
        if (['saveProgram','defaultProgram','archiveProgram','restoreProgram'].includes(action)) {
          const original = id ? programRow.get(id) : null;
          if (id && !original) return 'Program not found.';
          if (action === 'defaultProgram') {
            if (!original || original.archived_at) return 'Choose an active program.';
            clearDefault.run();
            markDefault.run(id);
            return null;
          }
          if (action === 'archiveProgram' || action === 'restoreProgram') {
            if (!original) return 'Program not found.';
            const archive = action === 'archiveProgram';
            if (Boolean(original.archived_at) === archive) return null;
            const now = clock();
            if (archive && input.confirmation !== original.name) return 'Type the program name to confirm.';
            if (archive && payouts.unresolvedPeriods(id)) return 'Resolve outstanding payout periods before archiving this program.';
            archiveProgram.run(archive ? new Date(now).toISOString() : null,id);
            if (archive) {
              payouts.endProgram(id,now);
              for (const creator of creators.all().filter(row => !row.archived_at && currentProgram(row,now) === id)) {
                editCreator.run(creator.name,null,creator.id);
                payouts.enroll(creator.id,null,now);
              }
            } else if (!JSON.parse(payouts.activeTerms(id,now)?.terms ?? 'null')) {
              payouts.terms(id,original.currency,JSON.parse(original.plan),now);
            }
            return null;
          }
          const name = clean(input.name,120), currency = clean(input.currency,3).toUpperCase();
          const plan = normalizeCompensation(input.plan);
          if (!name || !/^[A-Z]{3}$/.test(currency) || plan === undefined) return 'Enter valid details and compensation terms.';
          const now = clock();
          const effectiveAt = effectiveTime(input.effectiveDate,now);
          if (effectiveAt === null) return 'Choose today or a future effective date.';
          const programId = id ?? randomUUID();
          if (original?.archived_at) return 'Restore this program to edit its compensation.';
          if (original) editProgram.run(name,currency,JSON.stringify(plan),programId);
          else {
            const first = programs.all().every(row=>row.archived_at);
            newProgram.run(programId,name,currency,JSON.stringify(plan));
            if (first && viewer.role === 'admin') markDefault.run(programId);
          }
          const version = payouts.activeTerms(programId,effectiveAt);
          if (!version || currency !== version.currency || JSON.stringify(plan) !== JSON.stringify(terms(version).plan)) {
            payouts.terms(programId,currency,plan,effectiveAt);
          }
          return null;
        }
        return 'Choose a workspace action.';
      });
    },
  };
}
