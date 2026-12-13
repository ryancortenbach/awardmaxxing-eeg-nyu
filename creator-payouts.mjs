const day = 86_400_000;
const count = value => Number.isSafeInteger(value) && value >= 0;
const money = value => count(value) && value <= 100_000_000;
const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);

export function monthBounds(month) {
  if (typeof month !== 'string' || !/^20\d\d-(?:0[1-9]|1[0-2])$/.test(month)) return null;
  const start = Date.parse(month + '-01T00:00:00Z');
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end: +end };
}

export function compensationDate(value) {
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time : null;
}

export function normalizeCompensation(input) {
  if (input == null) return null;
  const { mode, cpmCents = 0, newPostCpmCents = 0, minimumViews = 0, maximumCents = null,
    baseCents = 0, floorCents = 0, minimumMonthlyPosts = 0, weeklyPostTarget = 0, milestones = [], batches = [] } = input;
  if (!['monthly','milestones','hybrid','cpm'].includes(mode) || !count(minimumViews) || !count(minimumMonthlyPosts) ||
      !count(weeklyPostTarget) ||
      ![cpmCents,newPostCpmCents,baseCents,floorCents].every(money) ||
      (maximumCents !== null && (!money(maximumCents) || maximumCents < floorCents)) ||
      !Array.isArray(milestones) || milestones.length > 10 ||
      milestones.some(row => !count(row?.views) || !money(row?.amountCents)) ||
      !Array.isArray(batches) || batches.length > 10 || batches.some(row =>
        !count(row?.posts) || row.posts < 1 || !count(row.minimumViews) || !money(row.amountCents) || !row.amountCents)) return undefined;
  const tiers = milestones.map(({views,amountCents}) => ({views,amountCents})).sort((a,b) => a.views - b.views);
  if (new Set(tiers.map(row => row.views)).size !== tiers.length) return undefined;
  const rules = new Map(batches.map(({posts,minimumViews,amountCents}) => [
    [posts,minimumViews,amountCents].join(':'),{posts,minimumViews,amountCents},
  ]));
  return { mode, cpmCents, newPostCpmCents, minimumViews, maximumCents, baseCents, floorCents, minimumMonthlyPosts, weeklyPostTarget,
    milestones:tiers,batches:[...rules.values()] };
}

const rate = (views, cents) => BigInt(views) * BigInt(cents);

function allocateCpm(items, weights, floor, cap) {
  const total = weights.reduce((a,b) => a + b, 0n);
  if (!total) return;
  const rounded = (total + 500n) / 1000n;
  let bounded = rounded < BigInt(floor) ? BigInt(floor) : rounded;
  if (cap !== null && bounded > BigInt(cap)) bounded = BigInt(cap);
  if (bounded > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Payout exceeds the supported amount.');
  let used = 0n, allocated = 0n;
  for (const [index, item] of items.entries()) {
    used += weights[index];
    const next = used * bounded / total;
    item.cpmCents = Number(next - allocated);
    allocated = next;
  }
}

const vestingTime = 14 * day;
const monthOf = time => new Date(time).toISOString().slice(0,7);
const postOrder = (a,b) => a.publishedAt.localeCompare(b.publishedAt) || a.id.localeCompare(b.id);
const batchKey = (currency,batch) => [currency,batch.posts,batch.minimumViews,batch.amountCents].join(':');

function copyKeys(copy) {
  const keys = copy.remoteId ? [JSON.stringify([copy.platform,copy.handle,copy.remoteId])] : [];
  try {
    const url = new URL(copy.url);
    const path = url.pathname.replace(/\/+$/,'');
    if (copy.platform === 'facebook' && path === '/watch') {
      const videoId = url.searchParams.get('v');
      if (/^\d{3,30}$/.test(videoId ?? '')) keys.push('copy:facebook:/watch?v='+videoId);
    } else if (path.split('/').length >= 3) keys.push('copy:'+copy.platform+':'+path);
  } catch { /* Older evidence can omit its source URL. */ }
  return keys;
}

function contentKeys(item) {
  return ['post:'+item.id,...(item.historyKeys ?? (item.copies ?? []).flatMap(copyKeys))];
}

function isPostPayout(item,row) {
  return item.payoutBasis === 'post' || (!item.payoutBasis && row.viewBasis !== 'combined' && item.amountCents > 0);
}

function postEvidence(post, start, cutoff, measure, combined, newPost) {
  const copies = post.copies.flatMap(copy => {
    const evidence = measure(copy,start,cutoff);
    return evidence ? [{platform:copy.platform,handle:copy.handle,url:copy.url,thumbnail:copy.thumbnail ?? post.thumbnail,...evidence}] : [];
  });
  if (!copies.length) return null;
  const winner = copies.reduce((a,b) => a.views >= b.views ? a : b);
  winner.wonCompensation = true;
  const combinedViews = sum(copies,'views');
  return { id:post.id,caption:post.caption,publishedAt:post.publishedAt,newPost,copies,winningViews:winner.views,
    combinedViews,views:combined ? combinedViews : winner.views,milestoneCents:0,cpmCents:0,thresholdViews:null,
    payoutBasis:combined ? 'monthly' : 'post',...(!combined ? {historyKeys:[...new Set(post.copies.flatMap(copyKeys))]} : {}) };
}

function pricePayout(plan, items, batches) {
  const combined = plan.mode === 'monthly';
  items.sort(postOrder);
  let remainingThreshold = plan.minimumViews;
  let remainingNewThreshold = plan.minimumViews;
  const weights = items.map(item => {
    if (plan.mode === 'milestones' || plan.mode === 'hybrid') {
      const tier = plan.milestones.findLast(tier => item.views >= tier.views);
      item.milestoneCents = tier?.amountCents ?? 0;
      item.thresholdViews = tier?.views ?? null;
    }
    if (plan.mode === 'milestones') return 0n;
    const eligible = Math.max(0,item.views - (combined ? remainingThreshold : plan.minimumViews));
    remainingThreshold = Math.max(0,remainingThreshold - item.views);
    const newViews = combined && item.newPost ? Math.max(0,item.views - remainingNewThreshold) : 0;
    if (item.newPost) remainingNewThreshold = Math.max(0,remainingNewThreshold - item.views);
    return rate(eligible,plan.cpmCents) + rate(newViews,plan.newPostCpmCents);
  });
  allocateCpm(items,weights,plan.floorCents,plan.maximumCents);
  for (const item of items) item.amountCents = item.milestoneCents + item.cpmCents;
  const amountCents = plan.baseCents + sum(items,'amountCents') + sum(batches,'totalCents');
  if (!Number.isSafeInteger(amountCents)) throw new RangeError('Payout exceeds the supported amount.');
  if (!items.length && !amountCents) return null;
  return { amountCents, baseCents:plan.baseCents, batches, items, viewBasis:combined ? 'combined' : 'winning',
    winningViews:sum(items,'winningViews'), combinedViews:sum(items,'combinedViews'),
    paidPosts:items.filter(item => item.amountCents > 0).length };
}

function monthlyPayout({plan,posts,period,eligibleSince,eligibleUntil,assignmentStarts,now,measure}) {
  const start = Math.max(period.start,eligibleSince);
  const cutoff = Math.min(now,period.end - 1,eligibleUntil - 1);
  if (cutoff < start) return null;
  const recentSince = Math.max(period.start,assignmentStarts);
  const items = posts.flatMap(post => {
    if (post.published > cutoff) return [];
    const evidence = postEvidence(post,start,cutoff,measure,true,post.published >= recentSince);
    return evidence ? [evidence] : [];
  });
  return pricePayout(plan,items,[]);
}

function publications(posts) {
  return posts.flatMap(post => {
    const published = Date.parse(post.publishedAt);
    return post.status === 'excluded' || !Number.isFinite(published) ? [] : [{...post,published}];
  }).sort((a,b)=>a.published-b.published || a.id.localeCompare(b.id));
}

function closedContent(rows) {
  const pricedIds = new Set();
  const batchMembers = new Map();
  for (const row of rows) {
    const items = (row.items ?? []).filter(item=>isPostPayout(item,row));
    for (const item of items) for (const key of contentKeys(item)) pricedIds.add(key);
    for (const batch of row.batches ?? []) {
      if (!batch.completed) continue;
      const key = batchKey(row.currency,batch);
      // Older reviews recorded a batch count without its member IDs.
      const members = batch.postIds ?? (row.items ?? []).filter(item=>item.views >= batch.minimumViews)
        .slice(0,batch.completed * batch.posts).map(item=>item.id);
      const used = batchMembers.get(key) ?? new Set();
      for (const id of members) used.add('post:'+id);
      if (batch.historyKeys) for (const key of batch.historyKeys) used.add(key);
      else for (const item of row.items ?? []) if (members.includes(item.id)) for (const key of contentKeys(item)) used.add(key);
      batchMembers.set(key,used);
    }
  }
  return {pricedIds,batchMembers};
}

function contentPayouts({segments,posts,period,assignmentEnds,now,measure,closed}) {
  const asOf = Math.min(now,period.end - 1);
  const open = now < period.end;
  const hasCarry = segments.some(({plan})=>plan.minimumMonthlyPosts > 0 || plan.batches.length > 0);
  const byMonth = new Map();
  const assigned = [];
  let index = 0;
  for (const post of posts) {
    if (post.published > asOf) break;
    while (segments[index]?.eligibleUntil <= post.published) index++;
    const segment = segments[index];
    if (!segment) break;
    if (segment.eligibleSince > post.published) continue;
    if (!hasCarry && post.published < period.start - vestingTime) continue;
    const month = monthOf(post.published);
    const dates = byMonth.get(month) ?? [];
    dates.push(post.published);
    byMonth.set(month,dates);
    assigned.push({post,segment,month,vesting:post.published + vestingTime});
  }

  const qualifyingMonths = new Map();
  const candidates = [];
  for (const entry of assigned) {
    const {post,segment,month,vesting} = entry;
    const {minimumMonthlyPosts,batches} = segment.plan;
    const gated = minimumMonthlyPosts > 0 || batches.length > 0;
    if (gated && vesting > asOf) continue;
    if (!gated && (vesting < period.start || (vesting >= period.end && (!open || post.published < period.start)))) continue;
    let availableAt = vesting;
    if (minimumMonthlyPosts) {
      if (!qualifyingMonths.has(minimumMonthlyPosts)) {
        qualifyingMonths.set(minimumMonthlyPosts,[...byMonth].flatMap(([key,dates])=>
          dates.length >= minimumMonthlyPosts ? [{month:key,confirmedAt:dates[minimumMonthlyPosts - 1]}] : []));
      }
      const qualifying = qualifyingMonths.get(minimumMonthlyPosts).find(candidate=>candidate.month >= month);
      if (!qualifying) continue;
      availableAt = Math.max(vesting,qualifying.confirmedAt);
    }
    const evidence = postEvidence(post,post.published,Math.min(asOf,vesting,assignmentEnds - 1),measure,false,post.published >= period.start);
    if (evidence) candidates.push({segment,evidence,availableAt});
  }
  candidates.sort((a,b)=> a.availableAt - b.availableAt || postOrder(a.evidence,b.evidence));

  const pendingBatches = new Map();
  const released = new Map();
  const result = new Map(segments.map(segment=>[segment,{items:[],batches:[]}]));
  const inPeriod = time => time >= period.start && time < period.end;
  for (const entry of candidates) {
    const {segment,evidence,availableAt} = entry;
    if (!segment.plan.batches.length) {
      released.set(evidence.id,availableAt);
      continue;
    }
    for (const batch of segment.plan.batches) {
      const key = batchKey(segment.currency,batch);
      if (evidence.views < batch.minimumViews || contentKeys(evidence).some(item=>closed.batchMembers.get(key)?.has(item))) continue;
      const pending = pendingBatches.get(key) ?? [];
      if (!pendingBatches.has(key)) pendingBatches.set(key,pending);
      pending.push(evidence);
      if (pending.length < batch.posts) continue;
      const members = pending.splice(0,batch.posts);
      const postIds = members.map(item=>item.id);
      for (const id of postIds) if (!released.has(id)) released.set(id,availableAt);
      if (inPeriod(availableAt)) {
        result.get(segment).batches.push({...batch,completed:1,totalCents:batch.amountCents,postIds,
          historyKeys:[...new Set(members.flatMap(contentKeys))]});
      }
    }
  }
  for (const {segment,evidence} of candidates) {
    const releasedAt = released.get(evidence.id);
    const estimated = open && !segment.plan.batches.length && !segment.plan.minimumMonthlyPosts &&
      releasedAt >= period.end && evidence.newPost;
    if ((inPeriod(releasedAt) || estimated) && !contentKeys(evidence).some(key=>closed.pricedIds.has(key))) {
      result.get(segment).items.push({...evidence,releasedAt});
    }
  }
  return segments.flatMap(segment => {
    const {items,batches} = result.get(segment);
    const payout = pricePayout(segment.plan,items,batches);
    return payout ? [{...payout,currency:segment.currency}] : [];
  });
}

const createReviewTables = `
  CREATE TABLE IF NOT EXISTS creator_workspace_payout_reviews (
    month TEXT NOT NULL, creator_id TEXT NOT NULL REFERENCES creator_workspace_creators(id), currency TEXT NOT NULL,
    calculated_at INTEGER NOT NULL, result TEXT NOT NULL,
    PRIMARY KEY(month,creator_id,currency)
  );
  CREATE TABLE IF NOT EXISTS creator_workspace_payout_payments (
    month TEXT NOT NULL, creator_id TEXT NOT NULL, currency TEXT NOT NULL, paid_at INTEGER NOT NULL, reference TEXT NOT NULL UNIQUE,
    PRIMARY KEY(month,creator_id,currency),
    FOREIGN KEY(month,creator_id,currency) REFERENCES creator_workspace_payout_reviews(month,creator_id,currency)
  );`;

export function openCreatorPayouts(db, clock = Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS creator_workspace_payout_plans (
      program_id TEXT NOT NULL REFERENCES creator_workspace_programs(id), effective_at INTEGER NOT NULL,
      currency TEXT NOT NULL, terms TEXT,
      PRIMARY KEY(program_id,effective_at)
    );
    CREATE TABLE IF NOT EXISTS creator_workspace_payout_enrollments (
      creator_id TEXT NOT NULL REFERENCES creator_workspace_creators(id), effective_at INTEGER NOT NULL,
      program_id TEXT REFERENCES creator_workspace_programs(id),
      PRIMARY KEY(creator_id,effective_at)
    );
  `);
  db.exec('BEGIN IMMEDIATE');
  try {
    const reviewFields = db.prepare("SELECT name FROM pragma_table_info('creator_workspace_payout_reviews')").all();
    if (reviewFields.length && !reviewFields.some(field => field.name === 'currency')) {
      db.exec(`ALTER TABLE creator_workspace_payout_payments RENAME TO workspace_payments_legacy;
        ALTER TABLE creator_workspace_payout_reviews RENAME TO workspace_reviews_legacy;
        ${createReviewTables}
        INSERT INTO creator_workspace_payout_reviews
          SELECT month,creator_id,json_extract(result,'$.currency'),calculated_at,result FROM workspace_reviews_legacy;
        INSERT INTO creator_workspace_payout_payments
          SELECT p.month,p.creator_id,r.currency,p.paid_at,p.reference FROM workspace_payments_legacy p
          JOIN creator_workspace_payout_reviews r USING(month,creator_id);
        DROP TABLE workspace_payments_legacy;
        DROP TABLE workspace_reviews_legacy;`);
    } else db.exec(createReviewTables);
    db.exec('CREATE INDEX IF NOT EXISTS creator_workspace_reviews_by_creator ON creator_workspace_payout_reviews(creator_id)');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  const legacyCreators = db.prepare(`SELECT c.id,c.program_id,c.joined_at FROM creator_workspace_creators c
    WHERE c.archived_at IS NULL AND c.program_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM creator_workspace_payout_enrollments e WHERE e.creator_id=c.id)`);
  const legacyPrograms = db.prepare(`SELECT p.id,p.currency,p.plan FROM creator_workspace_programs p
    WHERE p.archived_at IS NULL AND NOT EXISTS (
      SELECT 1 FROM creator_workspace_payout_plans v WHERE v.program_id=p.id)`);
  const setEnrollment = db.prepare(`INSERT INTO creator_workspace_payout_enrollments VALUES (?,?,?)
    ON CONFLICT(creator_id,effective_at) DO UPDATE SET program_id=excluded.program_id`);
  const setPlan = db.prepare(`INSERT INTO creator_workspace_payout_plans VALUES (?,?,?,?)
    ON CONFLICT(program_id,effective_at) DO UPDATE SET terms=excluded.terms,currency=excluded.currency`);
  const enrollment = db.prepare(`SELECT program_id AS programId,effective_at AS effectiveAt
    FROM creator_workspace_payout_enrollments WHERE creator_id=? AND effective_at<=? ORDER BY effective_at DESC LIMIT 1`);
  const assignmentHistory = db.prepare(`SELECT program_id AS programId,effective_at AS effectiveAt
    FROM creator_workspace_payout_enrollments WHERE creator_id=? ORDER BY effective_at`);
  const deleteScheduledMemberships = db.prepare('DELETE FROM creator_workspace_payout_enrollments WHERE program_id=? AND effective_at>?');
  const cancelCreatorSchedule = db.prepare('DELETE FROM creator_workspace_payout_enrollments WHERE creator_id=? AND effective_at>?');
  const removeAssignment = db.prepare('DELETE FROM creator_workspace_payout_enrollments WHERE creator_id=? AND effective_at=?');
  const activeVersion = db.prepare(`SELECT currency,terms,effective_at AS effectiveAt FROM creator_workspace_payout_plans
    WHERE program_id=? AND effective_at<=? ORDER BY effective_at DESC LIMIT 1`);
  const planHistory = db.prepare(`SELECT currency,terms,effective_at AS effectiveAt
    FROM creator_workspace_payout_plans WHERE program_id=? ORDER BY effective_at`);
  const deleteScheduledPlans = db.prepare('DELETE FROM creator_workspace_payout_plans WHERE program_id=? AND effective_at>?');
  const review = db.prepare(`INSERT OR IGNORE INTO creator_workspace_payout_reviews (month,creator_id,currency,calculated_at,result)
    VALUES (?,?,?,?,?)`);
  const reviewRows = `SELECT r.month,r.creator_id AS creatorId,r.currency,r.calculated_at AS calculatedAt,r.result,p.paid_at AS paidAt
    FROM creator_workspace_payout_reviews r LEFT JOIN creator_workspace_payout_payments p
    USING(month,creator_id,currency)`;
  const reviews = db.prepare(reviewRows + ' ORDER BY r.month DESC,r.creator_id,r.currency');
  const profileReviews = db.prepare(reviewRows + ' WHERE r.creator_id=? ORDER BY r.month DESC,r.currency');
  const payoutDetail = db.prepare(reviewRows + ' WHERE r.month=? AND r.creator_id=? AND r.currency=?');
  const hasClosed = db.prepare('SELECT 1 FROM creator_workspace_payout_reviews WHERE month=? LIMIT 1');
  const creatorReviews = db.prepare('SELECT result FROM creator_workspace_payout_reviews WHERE creator_id=?');
  const creatorHasReviews = db.prepare('SELECT 1 FROM creator_workspace_payout_reviews WHERE creator_id=? LIMIT 1');
  const deleteCreatorEnrollments = db.prepare('DELETE FROM creator_workspace_payout_enrollments WHERE creator_id=?');
  const openReviews = db.prepare(`SELECT r.creator_id AS creatorId,r.currency,json_extract(r.result,'$.amountCents') AS amountCents
    FROM creator_workspace_payout_reviews r LEFT JOIN creator_workspace_payout_payments p
    USING(month,creator_id,currency) WHERE r.month=? AND p.paid_at IS NULL AND json_extract(r.result,'$.amountCents')>0`);
  const specificReview = db.prepare('SELECT currency,result FROM creator_workspace_payout_reviews WHERE month=? AND creator_id=?');
  const paymentFor = db.prepare('SELECT reference,paid_at FROM creator_workspace_payout_payments WHERE month=? AND creator_id=? AND currency=?');
  const paymentReference = db.prepare('SELECT 1 FROM creator_workspace_payout_payments WHERE reference=?');
  const recordPayment = db.prepare('INSERT INTO creator_workspace_payout_payments (month,creator_id,currency,paid_at,reference) VALUES (?,?,?,?,?)');
  const now = clock();
  for (const row of legacyPrograms.all()) setPlan.run(row.id,now,row.currency,row.plan);
  for (const row of legacyCreators.all()) setEnrollment.run(row.id,Date.parse(row.joined_at) || now,row.program_id);

  function draft(scoped, month, now, stateForOwner, evidenceForOwner) {
    const period = monthBounds(month);
    const cutoff = Math.min(now,period.end - 1);
    const histories = new Map();
    return scoped.flatMap(creator => {
      const assignments = assignmentHistory.all(creator.id);
      const byCurrency = new Map();
      let state, posts, measure, closed;
      for (const [index,assignment] of assignments.entries()) {
        const {programId,effectiveAt} = assignment;
        if (effectiveAt > cutoff) break;
        const assignmentEnds = assignments[index + 1]?.effectiveAt ?? Infinity;
        if (!programId || assignmentEnds <= period.start - vestingTime) continue;
        if (!histories.has(programId)) histories.set(programId,planHistory.all(programId));
        const versions = histories.get(programId);
        const postSegments = [];
        const payouts = [];
        for (const [position,version] of versions.entries()) {
          const eligibleSince = Math.max(effectiveAt,version.effectiveAt);
          const eligibleUntil = Math.min(assignmentEnds,versions[position + 1]?.effectiveAt ?? Infinity);
          if (eligibleSince > cutoff || eligibleUntil <= eligibleSince) continue;
          const plan = normalizeCompensation(JSON.parse(version.terms));
          if (!plan || (plan.mode === 'monthly' && eligibleUntil <= period.start)) continue;
          if (!state) {
            state = stateForOwner(creator.owner);
            posts = publications(state.posts);
            measure = evidenceForOwner(creator.owner,state);
          }
          const covered = Math.max(0,Math.min(eligibleUntil,period.end) - Math.max(eligibleSince,period.start));
          plan.baseCents = Math.round(plan.baseCents * covered / (period.end - period.start));
          if (plan.mode === 'monthly') {
            const result = monthlyPayout({plan,posts,period,eligibleSince,eligibleUntil,assignmentStarts:effectiveAt,now,measure});
            if (result) payouts.push({...result,currency:version.currency});
          } else postSegments.push({plan,currency:version.currency,eligibleSince,eligibleUntil});
        }
        if (postSegments.length) {
          closed ??= closedContent(creatorReviews.all(creator.id).map(row=>JSON.parse(row.result)));
          payouts.push(...contentPayouts({segments:postSegments,posts,period,assignmentEnds,now,measure,closed}));
        }
        for (const result of payouts) {
          const entries = byCurrency.get(result.currency) ?? [];
          entries.push({...result,programId});
          byCurrency.set(result.currency,entries);
        }
      }
      return [...byCurrency].map(([currency,entries]) => {
        const items = entries.flatMap(row => row.items);
        const bases = new Set(entries.map(row => row.viewBasis));
        return { creatorId:creator.id,creatorName:creator.name,creatorEmail:creator.email,currency,paidAt:null,month,
          programEarnings:[...new Set(entries.map(row => row.programId))].map(programId=>({programId,
            amountCents:sum(entries.filter(row=>row.programId === programId),'amountCents')})),
          viewBasis:bases.size === 1 ? entries[0].viewBasis : 'mixed',
          amountCents:sum(entries,'amountCents'),baseCents:sum(entries,'baseCents'),batches:entries.flatMap(row => row.batches),
          items,winningViews:sum(entries,'winningViews'),combinedViews:sum(entries,'combinedViews'),views:sum(items,'views'),
          paidPosts:new Set([...items.filter(item=>item.amountCents > 0).map(item=>item.id),
            ...entries.flatMap(row=>row.batches.flatMap(batch=>batch.postIds ?? []))]).size };
      });
    });
  }

  function group(rows) {
    const currencies = new Map();
    for (const row of rows) currencies.set(row.currency,(currencies.get(row.currency) ?? 0) + row.amountCents);
    return [...currencies].map(([currency,amountCents]) => ({ currency,amountCents }));
  }

  function estimateFromRows(post,rows) {
    const keys = new Set(contentKeys(post));
    const videoAmounts = [];
    let periodTotal = false;
    for (const row of rows) {
      for (const item of row.items ?? []) {
        if (!contentKeys(item).some(key=>keys.has(key))) continue;
        if (isPostPayout(item,row)) videoAmounts.push({currency:row.currency,amountCents:item.amountCents});
        else periodTotal = true;
      }
      if ((row.batches ?? []).some(batch=>batch.postIds?.includes(post.id) || batch.historyKeys?.some(key=>keys.has(key)))) {
        periodTotal = true;
      }
    }
    if (periodTotal && !videoAmounts.some(item=>item.amountCents>0)) return {state:'period_total',amounts:[]};
    return videoAmounts.length ? {state:'eligible',amounts:group(videoAmounts)} : null;
  }

  const rowResult = row => ({...JSON.parse(row.result),month:row.month,creatorId:row.creatorId,currency:row.currency,
    calculatedAt:row.calculatedAt,paidAt:row.paidAt});
  const historyRow = row => {
    const { items = [], batches, ...summary } = row;
    return {...summary,paidPosts:row.paidPosts ?? new Set(items.filter(item=>item.amountCents>0).map(item=>item.id)).size,
      postCount:new Set(items.map(item=>item.id)).size};
  };
  const programEarnings = row => {
    const result = JSON.parse(row.result);
    if (result.programEarnings) return result.programEarnings;
    const programId = enrollment.get(row.creatorId,monthBounds(row.month).end - 1)?.programId;
    return programId ? [{programId,amountCents:result.amountCents}] : [];
  };

  return {
    hasHistory(id) { return Boolean(creatorHasReviews.get(id)); },
    deleteEnrollments(id) { deleteCreatorEnrollments.run(id); },
    enroll(id, programId, effectiveAt = Date.now()) { setEnrollment.run(id,effectiveAt,programId); },
    terms(id, currency, plan, effectiveAt = Date.now()) { setPlan.run(id,effectiveAt,currency,JSON.stringify(plan)); },
    activeAssignment(id, at) { return enrollment.get(id,at); },
    openReviews(month) { return openReviews.all(month); },
    assignments(id) { return assignmentHistory.all(id); },
    activeTerms(id, at) { return activeVersion.get(id,at); },
    versions(id) { return planHistory.all(id); },
    cancelSchedule(id, at) { cancelCreatorSchedule.run(id,at); },
    removeAssignment(id, at) { removeAssignment.run(id,at); },
    endProgram(id, at) { deleteScheduledPlans.run(id,at); deleteScheduledMemberships.run(id,at); },
    unresolvedPeriods(programId) {
      return new Set(reviews.all().filter(row => {
        if (row.paidAt !== null) return false;
        return programEarnings(row).some(part=>part.programId === programId && part.amountCents > 0);
      }).map(row => row.month)).size;
    },
    close(scoped,month,now,stateForOwner,evidenceForOwner) {
      const period = monthBounds(month);
      if (!period || period.end > now) return 'Choose a completed payout month.';
      if (hasClosed.get(month)) return null;
      const rows = draft(scoped,month,now,stateForOwner,evidenceForOwner);
      if (!rows.length) return 'There are no observed earnings for this period.';
      rows.forEach(row => review.run(month,row.creatorId,row.currency,now,JSON.stringify(row)));
      return null;
    },
    recordPayment({month, id, currency, paidAt, reference},now) {
      const period = monthBounds(month);
      const receipt = typeof reference === 'string' ? reference.trim() : '';
      if (!period || !Number.isSafeInteger(paidAt) || paidAt < period.end || paidAt > now || !receipt || receipt.length > 160) {
        return 'Enter the payment date and its confirmation reference.';
      }
      const rows = id ? specificReview.all(month,id) : [];
      if (!currency && rows.length > 1) return 'Choose a payout currency.';
      const row = currency ? rows.find(item => item.currency === currency) : rows[0];
      if (!row || JSON.parse(row.result).amountCents <= 0) return 'Choose a calculated payout with an outstanding balance.';
      const existing = paymentFor.get(month,id,row.currency);
      if (existing?.reference === receipt && existing.paid_at === paidAt) return null;
      if (existing || paymentReference.get(receipt)) return 'This payment or its reference has already been recorded.';
      recordPayment.run(month,id,row.currency,paidAt,receipt);
      return null;
    },
    earnings(scoped,programId) {
      const totals = new Map(scoped.map(row => [row.id,[]]));
      for (const row of reviews.all()) {
        const entries = totals.get(row.creatorId);
        if (!entries) continue;
        if (!programId) entries.push(JSON.parse(row.result));
        else {
          const part = programEarnings(row).find(item=>item.programId === programId);
          if (part) entries.push({currency:row.currency,amountCents:part.amountCents});
        }
      }
      return new Map([...totals].map(([id,rows])=>[id,group(rows)]));
    },
    spend(scoped) {
      const owned=new Set(scoped.map(creator=>creator.id));
      return reviews.all().filter(row=>owned.has(row.creatorId) && row.paidAt!==null).map(rowResult)
        .map(({currency,amountCents,paidAt})=>({currency,amountCents,paidAt}));
    },
    detail(id,month,currency) {
      const row=payoutDetail.get(month,id,currency);
      return row ? rowResult(row) : null;
    },
    estimate(creator,month,currency,now,stateForOwner,evidenceForOwner) {
      if (month!==monthOf(now)) return null;
      const row=draft([creator],month,now,stateForOwner,evidenceForOwner).find(payout=>payout.currency===currency);
      return row ? {...row,estimate:true} : null;
    },
    history(creator, now, state, evidenceForOwner, summaryOnly, {includeEstimates = false} = {}) {
      const rows=profileReviews.all(creator.id).map(rowResult);
      const current=new Date(now).toISOString().slice(0,7);
      const upcoming=draft([creator],current,now,()=>state,evidenceForOwner);
      const paid=rows.filter(row=>row.paidAt!==null);
      return { rows:summaryOnly ? rows.map(historyRow) : rows, paid:group(paid), unpaid:group([...rows.filter(row=>row.paidAt===null),...upcoming]),
        ...(includeEstimates ? {estimates:upcoming.map(row=>({...historyRow(row),estimate:true}))} : {}),
        nextPayoutAt:monthBounds(current).end, lastPaidAt:paid.length?Math.max(...paid.map(row=>row.paidAt)):null };
    },
    postEstimate(creator,post,now,state,evidenceForOwner) {
      if (post.status === 'excluded') return {state:'excluded',amounts:[]};
      const reviewed = estimateFromRows(post,creatorReviews.all(creator.id).map(row=>JSON.parse(row.result)));
      if (reviewed) return reviewed;
      const published = Date.parse(post.publishedAt);
      if (!Number.isFinite(published) || published>now) return {state:'eligible',amounts:[]};
      const planAt = time => {
        const programId = enrollment.get(creator.id,time)?.programId;
        const version = programId ? activeVersion.get(programId,time) : null;
        return version ? normalizeCompensation(JSON.parse(version.terms)) : null;
      };
      const postingPlan = planAt(published);
      const currentPlan = planAt(now);
      if (postingPlan?.mode === 'monthly' || (!postingPlan && currentPlan?.mode === 'monthly')) {
        return {state:'period_total',amounts:[]};
      }
      if (!postingPlan) return {state:currentPlan ? 'before_program' : 'no_program',amounts:[]};
      const current = monthOf(now);
      const eligibleMonth = monthOf(published+vestingTime);
      const months = eligibleMonth<current && !hasClosed.get(eligibleMonth) ? [current,eligibleMonth] : [current];
      for (const month of months) {
        const estimate = estimateFromRows(post,draft([creator],month,now,()=>state,evidenceForOwner));
        if (estimate) return estimate;
      }
      return {state:'eligible',amounts:[]};
    },
    list(scoped,month,now,stateForOwner,evidenceForOwner,summaryOnly) {
      const current = new Date(now).toISOString().slice(0,7);
      const visible = new Set(scoped.map(row => row.id));
      const past = reviews.all().filter(row => visible.has(row.creatorId)).map(rowResult);
      const paid = past.filter(row => row.paidAt !== null);
      const upcoming = draft(scoped,current,now,stateForOwner,evidenceForOwner);
      const periods = [...new Set([current,...past.map(row => row.month)])].map(key => {
        const ongoing = key === current;
        const rows = ongoing ? upcoming : past.filter(row => row.month === key);
        const payable = rows.filter(row => row.amountCents > 0);
        const paidAt = payable.length && payable.every(row => row.paidAt) ? Math.max(...payable.map(row => row.paidAt)) : null;
        return { month:key, ongoing, endsAt:monthBounds(key).end - 1,
          calculatedCreators:new Set(rows.map(row => row.creatorId)).size, totals:group(rows), paidAt };
      });
      const detail = periods.find(row => row.month === month);
      const selected = detail?.ongoing ? upcoming : past.filter(row => row.month === month);
      return { unpaid:group([...upcoming,...past.filter(row=>row.paidAt===null)]), paid:group(paid),
        lastPaidAt:paid.length ? Math.max(...paid.map(row=>row.paidAt)) : null, nextPayoutAt:monthBounds(current).end,
        periods, detail:detail ? { ...detail, creators:summaryOnly ? selected.map(historyRow) : selected } : null };
    },
  };
}
