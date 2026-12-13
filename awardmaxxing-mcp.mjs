import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod/v4';
import { openScholarshipDirectory, reportableScholarship } from './public-scholarships.mjs';
import { awardAmount } from './public-scholarship-layout.mjs';
import { awardCurrency } from './public/catalog.mjs';
import { parseProfileImport } from './public/onboarding-profile-import.mjs';
import { grades, gradYears, levels, states } from './public/reference-onboarding-data.mjs';

const version = '1.0.0';
const draftLifetimeMs = 15 * 60_000;
const maxDraftBytes = 1700;
const nonceBytes = 12;
const tagBytes = 16;
const maxTokenLength = 2400;
const eligibilityNote = 'These are candidate scholarships. Confirm eligibility and current availability on each sponsor’s page.';
const annotation = (title) => ({ title, readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true });
const educationLevelChoices = ['high-school', 'undergraduate', 'graduate', 'trade-school', 'nontraditional'];
const studySnippet = z.string().trim().min(1).max(190);
const draftPayload = z.strictObject({
  education: z.strictObject({
    studyCountry: z.enum(['US', 'CA']).optional(),
    educationLevel: z.enum(levels).optional(),
    schoolStatus: z.enum([...new Set(Object.values(grades).flat())]).optional(),
    gradYear: z.enum(gradYears).optional(),
    schoolOfStudy: z.string().trim().min(1).max(130).optional(),
    majors: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
  }).optional(),
  details: z.strictObject({
    goals: studySnippet.optional(), activities: studySnippet.optional(), honors: studySnippet.optional(),
    work_experience: studySnippet.optional(), community_impact: studySnippet.optional(),
  }).optional(),
});

const listingSchema = {
  id: z.string(), name: z.string(), sponsor: z.string(), amount: z.string(), currency: z.string(), deadline: z.string(),
  deadlineAt: z.string().optional(), deadlineTimeZone: z.string().optional(), deadlineType: z.string(),
  status: z.enum(['listed-open', 'priority-passed', 'closed', 'unconfirmed']), sourceCheckedOn: z.string(),
  listingUrl: z.url(), sponsorUrl: z.url(),
};
const listingDetailsSchema = {
  ...listingSchema, description: z.string(), requirements: z.array(z.string()), educationLevels: z.array(z.string()),
  countries: z.array(z.string()), region: z.string().optional(), requiredSchool: z.string().optional(),
};

function result(data, text = JSON.stringify(data)) {
  return { structuredContent: data, content: [{ type: 'text', text }] };
}

function toolError(message) {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

function listing(award, origin) {
  return { id: award.id, name: award.name, sponsor: award.sourceName || new URL(award.url).hostname,
    amount: [awardAmount(award), award.amountCadence].filter(Boolean).join(' · '), currency: awardCurrency(award), deadline: award.deadline,
    deadlineAt: typeof award.deadlineAt === 'string' ? award.deadlineAt : undefined,
    deadlineTimeZone: typeof award.deadlineTimeZone === 'string' ? award.deadlineTimeZone : undefined,
    deadlineType: award.deadlineLabel || (award.admissionConsideration ? 'Admission consideration' : 'Application deadline'),
    status: award.open ? 'listed-open' : award.lateConsideration ? 'priority-passed' : award.archivedBeforeDeadline ? 'unconfirmed' : 'closed',
    sourceCheckedOn: award.checked, listingUrl: new URL(award.path, origin).href, sponsorUrl: award.url };
}

function reviewLink(key, reply, origin, now) {
  const nonce = randomBytes(nonceBytes);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from('awardmaxxing-profile-import-v1:' + origin));
  const expiresAt = now + draftLifetimeMs;
  const ciphertext = Buffer.concat([cipher.update(expiresAt + '\n' + reply, 'utf8'), cipher.final()]);
  const token = Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString('base64url');
  return { reviewUrl: origin + '/onboarding?import=1#profile=' + token, expiresAt: new Date(expiresAt).toISOString() };
}

function decryptReply(key, token, origin, now) {
  if (typeof token !== 'string' || !/^[\w-]+$/.test(token) || token.length > maxTokenLength) return null;
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.length <= nonceBytes + tagBytes || bytes.toString('base64url') !== token) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, nonceBytes));
    decipher.setAAD(Buffer.from('awardmaxxing-profile-import-v1:' + origin));
    decipher.setAuthTag(bytes.subarray(nonceBytes, nonceBytes + tagBytes));
    const decoded = Buffer.concat([
      decipher.update(bytes.subarray(nonceBytes + tagBytes)), decipher.final(),
    ]).toString('utf8');
    const delimiter = decoded.indexOf('\n');
    const expiresAt = Number(decoded.slice(0, delimiter));
    return Number.isSafeInteger(expiresAt) && expiresAt > now ? decoded.slice(delimiter + 1) : null;
  } catch {
    return null;
  }
}

export function createAwardMaxxingMcp({ catalog, archive, profileKey, now = () => new Date() }) {
  if (typeof profileKey !== 'string' || !/^[\w-]{43}$/.test(profileKey)) {
    throw new Error('AWARD_MCP_PROFILE_KEY must be a base64url-encoded 32-byte key.');
  }
  const key = Buffer.from(profileKey, 'base64url');
  if (key.length !== 32 || key.toString('base64url') !== profileKey) throw new Error('Invalid AWARD_MCP_PROFILE_KEY encoding.');

  function createServer(origin) {
    const server = new McpServer({ name: 'awardmaxxing', title: 'AwardMaxxing', version }, {
      instructions: 'AwardMaxxing provides public scholarship search, sponsor details, and reviewable drafts for new profiles using student-selected education and activity details.',
    });
    server.registerTool('search_scholarships', {
      title: 'Search scholarships',
      description: 'Find open public scholarship listings by award, institution, field, country, education level, or U.S. state. Results are potential matches, subject to sponsor confirmation.',
      inputSchema: z.strictObject({
        query: z.string().trim().max(120).describe('Short award, school, or field keyword.').optional(),
        country: z.enum(['US', 'CA']).describe('Country of the listings.').optional(),
        educationLevel: z.enum(educationLevelChoices).optional(),
        state: z.enum(Object.values(states)).describe('U.S. state code for state-specific awards.').optional(),
        page: z.int().min(1).max(500).optional(),
      }),
      outputSchema: z.object({ results: z.array(z.object(listingSchema)), total: z.int(), page: z.int(),
        nextPage: z.int().nullable(), browseUrl: z.url(), eligibilityNote: z.string() }),
      annotations: annotation('Search scholarships'),
    }, options => {
      if (options.state && options.country === 'CA') return toolError('Use a U.S. state with U.S. search, or remove the state to search Canada.');
      const time = now();
      const directory = openScholarshipDirectory(catalog(time), { ...options, country: options.country?.toLowerCase() }, time);
      const results = directory.awards.map(award => listing(award, origin));
      const browser = new URL('/scholarships', origin);
      browser.searchParams.set('view', 'search');
      for (const [name, value] of Object.entries({ q: directory.query, country: directory.country, level: directory.level,
        state: directory.state, page: directory.page > 1 ? directory.page : null })) {
        if (value) browser.searchParams.set(name, value);
      }
      browser.hash = 'open-scholarships';
      return result({ results, total: directory.total, page: directory.page,
        nextPage: directory.next ? directory.page + 1 : null, browseUrl: browser.href, eligibilityNote });
    });

    server.registerTool('get_scholarship', {
      title: 'Get scholarship details',
      description: 'Read a public scholarship by its AwardMaxxing listing ID. Includes recorded requirements, deadline, and the official sponsor link.',
      inputSchema: z.strictObject({ id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,150}$/) }),
      outputSchema: z.object({ scholarship: z.object(listingDetailsSchema), eligibilityNote: z.string() }),
      annotations: annotation('Get scholarship details'),
    }, ({ id }) => {
      const time = now();
      const award = reportableScholarship(catalog(time), archive, id, time);
      if (!award) return toolError('No reviewed public listing has that ID. Search scholarships to find a listing.');
      return result({ scholarship: { ...listing(award, origin), description: award.description.slice(0, 2000),
        requirements: award.eligibility.slice(0, 24).map(value => value.slice(0, 450)), educationLevels: award.education,
        countries: [...new Set([award.country, ...(Array.isArray(award.countries) ? award.countries : [])].filter(value => typeof value === 'string'))],
        region: typeof award.region === 'string' ? award.region : undefined, requiredSchool: award.requiredSchool?.name }, eligibilityNote });
    });

    server.registerTool('prepare_profile_import', {
      title: 'Prepare an AwardMaxxing profile draft',
      description: 'Create a short-lived private review link for a new AwardMaxxing profile from student-selected education and activity details. The browser allows editing or deselection before approval. Supported fields exclude personal identifiers, contact information, transcripts, citizenship, health, and finances.',
      inputSchema: draftPayload,
      outputSchema: z.object({ reviewUrl: z.url(), expiresAt: z.iso.datetime(), fieldCount: z.int() }),
      annotations: annotation('Prepare an AwardMaxxing profile draft'),
    }, value => {
      const reply = JSON.stringify({ format: 'awardmaxxing-profile-v1', ...value });
      if (Buffer.byteLength(reply) > maxDraftBytes) return toolError('Shorten the profile details and try again.');
      let fieldCount;
      try { fieldCount = parseProfileImport(reply).length; }
      catch { return toolError('Add at least one supported education or activity detail to make a profile draft.'); }
      const data = { ...reviewLink(key, reply, origin, now().getTime()), fieldCount };
      return result(data, `[Review your AwardMaxxing profile draft](${data.reviewUrl}). The link expires in 15 minutes. Choose what to add on AwardMaxxing.`);
    });
    return server;
  }

  return {
    async handle(req, res, payload, origin) {
      const server = createServer(origin);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.once('close', () => { void server.close().catch(() => {}); });
      await server.connect(transport);
      await transport.handleRequest(req, res, payload);
    },
    openDraft: (token, origin) => decryptReply(key, token, origin, now().getTime()),
  };
}
