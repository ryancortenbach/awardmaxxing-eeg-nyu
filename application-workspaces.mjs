import { randomUUID } from 'node:crypto';
import { hashReview } from './engine.mjs';
import { sponsorUrl } from './public-scholarships.mjs';
import { scholarshipEssay } from './public/application-prep.mjs';
import { applicationWorkspaceSource } from './public/scholarship-decisions.mjs';
import { wordCount } from './public/catalog.mjs';

const baseItem = { id: 'instructions', label: 'Review the sponsor’s instructions' };
const admissionItem = { id: 'admission-applied', label: 'Submitted my application to the college' };
export const workspaceTextLimit = 12000;

export function workspaceSponsor(award, now = new Date()) {
  const source = applicationWorkspaceSource(award, now);
  if (!source) return null;
  const url = sponsorUrl(award.application?.url) || source;
  const documents = Array.isArray(award.documents) ? award.documents : [];
  const labels = [...new Set(documents.filter(label => typeof label === 'string' && label.trim())
    .map(label => label.trim()))].slice(0, 30);
  const admission = award.admissionConsideration === true;
  const items = [admission ? { id: 'instructions', label: 'Review the college’s admission instructions' } : baseItem,
    ...labels.map(label => ({ id: hashReview(label), label })), ...(admission ? [admissionItem] : [])];
  const essay = scholarshipEssay(award);
  return { name: award.name, url, items, admission, ...(essay ? { essay } : {}) };
}

function nextWorkspaceAction(sponsor, data) {
  if (!sponsor || data.checked.includes(admissionItem.id)) return {};
  const step = (nextAction, kind, itemId) => ({
    nextAction, nextActionTarget: itemId ? { kind, itemId } : { kind },
  });
  if (!data.checked.includes(baseItem.id)) return step(sponsor.items[0].label, 'checklist', baseItem.id);
  if (sponsor.essay) {
    const words = wordCount(data.text);
    if (!words) return step('Start your essay', 'essay');
    const selected = data.selectedPrompt ?? 0;
    const previousPrompt = data.essay?.prompts[selected];
    const currentPrompt = sponsor.essay.prompts[selected] ?? sponsor.essay.prompts[0];
    if (previousPrompt && previousPrompt.text !== currentPrompt.text) return step('Review the current essay prompt', 'prompt');
    if (sponsor.essay.minWords && words < sponsor.essay.minWords) return step('Continue your essay to meet the word minimum', 'essay');
    if (sponsor.essay.maxWords && words > sponsor.essay.maxWords) return step('Shorten your essay to the word limit', 'essay');
  }
  const remaining = sponsor.items.filter(item => item.id !== admissionItem.id && !data.checked.includes(item.id));
  if (remaining.length) return step(remaining.length === 1 ? 'Check the remaining requirement' :
    `Check ${remaining.length} remaining requirements`, 'checklist', remaining[0].id);
  return step(sponsor.admission ? 'Review your college application' : 'Review your application', 'review');
}

export function createApplicationWorkspaces(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS application_workspaces (
    award_id TEXT PRIMARY KEY, data TEXT NOT NULL, version TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS application_essay_versions (
    id TEXT PRIMARY KEY, award_id TEXT NOT NULL, text TEXT NOT NULL,
    prompt_title TEXT NOT NULL, prompt_text TEXT NOT NULL, saved_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS application_essay_alternatives (
    version_id TEXT PRIMARY KEY REFERENCES application_essay_versions(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS application_essay_versions_award ON application_essay_versions(award_id)`);
  const find = db.prepare('SELECT * FROM application_workspaces WHERE award_id = ?');
  const list = db.prepare(`SELECT award_id AS awardId, json_extract(data, '$.name') AS awardName, updated_at AS at,
    EXISTS(SELECT 1 FROM json_each(data, '$.checked') WHERE value = 'admission-applied') AS admissionApplied
    FROM application_workspaces ORDER BY updated_at DESC, award_id`);
  const replace = db.prepare(`INSERT INTO application_workspaces VALUES (?, ?, ?, ?)
    ON CONFLICT(award_id) DO UPDATE SET data = excluded.data, version = excluded.version, updated_at = excluded.updated_at`);
  const advanceRevision = db.prepare('UPDATE application_workspaces SET version = ?, updated_at = ? WHERE award_id = ?');
  const remove = db.prepare('DELETE FROM application_workspaces WHERE award_id = ?');
  const removeVersions = db.prepare('DELETE FROM application_essay_versions WHERE award_id = ?');
  const versionKind = "CASE WHEN alternative.version_id IS NULL THEN 'draft' ELSE 'alternative' END AS kind";
  const versions = db.prepare(`SELECT essay.id, essay.prompt_title AS promptTitle, essay.saved_at AS savedAt, ${versionKind}
    FROM application_essay_versions essay LEFT JOIN application_essay_alternatives alternative ON alternative.version_id = essay.id
    WHERE essay.award_id = ? ORDER BY essay.rowid DESC`);
  const version = db.prepare(`SELECT essay.id, essay.text, essay.prompt_title AS promptTitle,
    essay.prompt_text AS promptText, essay.saved_at AS savedAt, ${versionKind}
    FROM application_essay_versions essay LEFT JOIN application_essay_alternatives alternative ON alternative.version_id = essay.id
    WHERE essay.award_id = ? AND essay.id = ?`);
  const rememberVersion = db.prepare(`INSERT OR IGNORE INTO application_essay_versions
    (id, award_id, text, prompt_title, prompt_text, saved_at) VALUES (?, ?, ?, ?, ?, ?)`);
  const rememberAlternative = db.prepare('INSERT INTO application_essay_alternatives (version_id) VALUES (?)');
  const matchAlternative = db.prepare(`SELECT 1 FROM application_essay_versions essay
    JOIN application_essay_alternatives alternative ON alternative.version_id = essay.id
    WHERE essay.award_id = ? AND essay.text = ? AND essay.prompt_title = ? AND essay.prompt_text = ? LIMIT 1`);
  const savedData = row => row ? JSON.parse(row.data) : { text: '', checked: [] };
  const summary = (id, data, row, sponsor) => ({ awardId: id, awardName: data.name, at: row.updated_at,
    ...(data.checked.includes(admissionItem.id) ? { admissionApplied: true } : {}), ...nextWorkspaceAction(sponsor, data) });

  function view(id, sponsor, submitted, includeVersions = true) {
    const row = find.get(id);
    if (!row && (!sponsor || submitted)) return null;
    const data = savedData(row);
    const items = sponsor?.items ?? data.items;
    const name = sponsor?.name ?? data.name;
    const editable = Boolean(sponsor) && !submitted;
    const essay = sponsor ? sponsor.essay : data.essay;
    const selectedPrompt = essay?.prompts[data.selectedPrompt] ? data.selectedPrompt : 0;
    const history = includeVersions && row ? versions.all(id) : [];
    return {
      awardId: id, awardName: name, text: data.text, items,
      checked: items.filter(item => data.checked.includes(item.id)).map(item => item.id),
      revision: hashReview([row?.version, sponsor, submitted]), editable,
      saved: Boolean(row), status: submitted ? 'submitted' : sponsor ? 'open' : 'closed',
      ...((sponsor?.admission ?? data.admission) ? { admission: true } : {}),
      ...(row ? { summary: summary(id, data, row, editable ? sponsor : null) } : {}),
      ...(editable ? { sponsorUrl: sponsor.url } : {}),
      ...(essay ? { essay, selectedPrompt } : {}),
      ...(data.essayVersion ? { essayVersionId: data.essayVersion } : {}),
      ...(history.length ? { essayVersions: history } : {}),
    };
  }

  function save(id, sponsor, submitted, input, chosenLesson) {
    const current = view(id, sponsor, submitted, false);
    if (!current) return { status: 404, body: { error: 'Application workspace unavailable.' } };
    if (!current.editable) return { status: 409, body: { error: 'This workspace is available for reference. Reopen it to view your saved draft.' } };
    if (input?.revision !== current.revision) return { status: 409, body: { error: 'This draft or the sponsor checklist changed. Copy any unsaved text before reopening the workspace.' } };
    if (typeof input.text !== 'string' || input.text.length > workspaceTextLimit || !Array.isArray(input.checked) ||
        input.checked.length > current.items.length || input.checked.some(id => !current.items.some(item => item.id === id))) {
      return { status: 400, body: { error: 'Check the draft length and checklist items.' } };
    }
    const selectedPrompt = input.selectedPrompt ?? current.selectedPrompt;
    if (selectedPrompt !== undefined && (!Number.isInteger(selectedPrompt) || !current.essay?.prompts[selectedPrompt])) {
      return { status: 400, body: { error: 'Choose an essay prompt from this scholarship.' } };
    }
    const checked = current.items.filter(item => input.checked.includes(item.id)).map(item => item.id);
    const text = input.text.trim() ? input.text : '';
    const prepare = input.prepare === true && !current.saved;
    const prior = find.get(id);
    const priorData = savedData(prior);
    const lessonId = current.essay ? chosenLesson ?? priorData.lessonId : undefined;
    const lessonChanged = lessonId !== priorData.lessonId;
    if (!prepare && !lessonChanged && !current.saved && !text && !checked.length && !selectedPrompt) return { status: 200, body: current };
    if (prepare || lessonChanged || current.text !== text || JSON.stringify(current.checked) !== JSON.stringify(checked) ||
        current.selectedPrompt !== selectedPrompt) {
      const priorPrompt = priorData.essay?.prompts[priorData.selectedPrompt ?? 0];
      const nextPrompt = sponsor.essay?.prompts[selectedPrompt];
      const revision = randomUUID();
      const savedAt = new Date().toISOString();
      let essayVersion;
      if (priorPrompt && priorData.text && !priorData.essayVersion) {
        rememberVersion.run(prior.version, id, priorData.text, priorPrompt.title, priorPrompt.text, prior.updated_at);
      }
      if (nextPrompt && text) {
        const sameEssay = priorPrompt?.text === nextPrompt.text && priorPrompt.title === nextPrompt.title && priorData.text === text;
        essayVersion = sameEssay ? (priorData.essayVersion ?? prior.version) : revision;
        if (!sameEssay) rememberVersion.run(essayVersion, id, text, nextPrompt.title, nextPrompt.text, savedAt);
      }
      replace.run(id, JSON.stringify({ name: sponsor.name, items: sponsor.items, text, checked, admission: sponsor.admission,
        essay: sponsor.essay, selectedPrompt, essayVersion, lessonId }), revision, savedAt);
    }
    return { status: 200, body: view(id, sponsor, submitted) };
  }

  function saveAlternative(id, sponsor, submitted, input, chosenLesson) {
    const current = view(id, sponsor, submitted, false);
    if (!current) return { status: 404, body: { error: 'Application workspace unavailable.' } };
    if (!current.editable || input?.revision !== current.revision) {
      return { status: 409, body: { error: 'Your draft or the sponsor’s prompt changed. Copy any unsaved text before reopening the workspace.' } };
    }
    const selectedPrompt = input?.selectedPrompt;
    const prompt = Number.isInteger(selectedPrompt) && current.essay?.prompts[selectedPrompt];
    const text = input?.text;
    if (!prompt || typeof text !== 'string' || !text.trim() || text.length > workspaceTextLimit) {
      return { status: 400, body: { error: 'Choose a prompt and enter an essay to save as an alternative.' } };
    }
    if (!current.saved || (chosenLesson && chosenLesson !== savedData(find.get(id)).lessonId)) {
      save(id, sponsor, submitted, {
        revision: current.revision, text: current.text, checked: current.checked, prepare: true,
      }, chosenLesson);
    }
    if (!matchAlternative.get(id, text, prompt.title, prompt.text)) {
      const versionId = randomUUID();
      const savedAt = new Date().toISOString();
      rememberVersion.run(versionId, id, text, prompt.title, prompt.text, savedAt);
      rememberAlternative.run(versionId);
      advanceRevision.run(randomUUID(), savedAt, id);
    }
    return { status: 200, body: view(id, sponsor, submitted) };
  }

  function discard(id, sponsor, submitted, revision) {
    const current = view(id, sponsor, submitted, false);
    if (!current?.saved) return { status: 200, body: { removed: true } };
    if (revision !== current.revision) return { status: 409, body: { error: 'The saved draft changed. Reopen the workspace before deleting it.' } };
    remove.run(id);
    removeVersions.run(id);
    return { status: 200, body: { removed: true } };
  }

  function commit(change) {
    if (db.isTransaction) return change();
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = change();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return { view, lessonId: id => savedData(find.get(id)).lessonId, essayVersion: (id, versionId) => version.get(id, versionId),
    save: (...args) => commit(() => save(...args)),
    saveAlternative: (...args) => commit(() => saveAlternative(...args)),
    discard: (...args) => commit(() => discard(...args)),
    list: sponsorFor => list.all().map(({ admissionApplied, ...entry }) => {
      const sponsor = sponsorFor?.(entry.awardId);
      return { ...entry, ...(admissionApplied ? { admissionApplied: true } : {}),
        ...(sponsor ? nextWorkspaceAction(sponsor, savedData(find.get(entry.awardId))) : {}) };
    }) };
}
