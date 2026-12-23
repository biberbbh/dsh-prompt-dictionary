/**
 * Host half of the prompt dictionary bundle.
 *
 * The dictionary itself stays in this browser's localStorage. The Host gives the
 * conversation's agent one way to feed it, without ever naming a template:
 *
 * - the `prompt_dictionary_save` tool takes a summarized prompt body (with
 *   named `{{空位}}` blanks), optional per-blank options and a short reason, and
 *   stores it as an UNNAMED pending draft on this machine;
 * - `GET  /api/prompt-dictionary/pending` lists those drafts for the dictionary
 *   panel, and `POST /api/prompt-dictionary/pending/dismiss` removes one once the
 *   user saved or discarded it.
 *
 * The user names the draft in the panel; only then does it enter the dictionary.
 * Templates never reach the model until the user inserts one into the composer.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const TOOL_NAME = 'prompt_dictionary_save';
const PENDING_PATH = '/api/prompt-dictionary/pending';
const DISMISS_PATH = '/api/prompt-dictionary/pending/dismiss';
/** A fill-in blank: `{{name}}`, trimmed and possibly reused. */
const TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;
/** A pending draft this long is refused; the panel's edit view is for prompts, not documents. */
const MAX_BODY = 20000;
const MAX_REASON = 500;
/** Pending drafts kept before the next save is refused. */
const MAX_DRAFTS = 50;

/** Absolute path of the pending-draft file: `~/.dsh/prompt-dictionary-drafts.json`. */
function draftsFile() {
  return path.join(os.homedir(), '.dsh', 'prompt-dictionary-drafts.json');
}

/**
 * List the distinct blanks of one prompt body, in first-use order.
 * @param {string} body - template text.
 * @returns {string[]} blank names.
 */
function blankNames(body) {
  const names = [];
  for (const match of String(body).matchAll(TOKEN)) {
    const name = match[1].trim();
    if (name !== '' && !names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * Keep only usable candidate values, for blanks that exist in the body.
 * @param {unknown} value - options supplied by the agent.
 * @param {string[]} blanks - blank names of the body.
 * @returns {Record<string, string[]>} the surviving options.
 */
function normalizeOptions(value, blanks) {
  const options = {};
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return options;
  for (const [blank, list] of Object.entries(value)) {
    if (!blanks.includes(blank) || !Array.isArray(list)) continue;
    const values = [];
    for (const entry of list) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim();
      if (trimmed !== '' && !values.includes(trimmed)) values.push(trimmed);
      if (values.length >= 20) break;
    }
    if (values.length > 0) options[blank] = values;
  }
  return options;
}

/**
 * Read the pending drafts from disk, skipping malformed records.
 * @returns {object[]} drafts, newest first.
 */
function loadDrafts() {
  try {
    const raw = fs.readFileSync(draftsFile(), 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.drafts) ? parsed.drafts : [];
    return list
      .filter(item => item !== null && typeof item === 'object'
        && typeof item.id === 'string' && typeof item.body === 'string')
      .map(item => ({
        id: item.id,
        kind: item.kind === 'persona' ? 'persona' : 'prompt',
        body: item.body,
        options: item.options !== null && typeof item.options === 'object' ? item.options : {},
        reason: typeof item.reason === 'string' ? item.reason : '',
        createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0,
      }))
      .sort((left, right) => right.createdAt - left.createdAt)
      .slice(0, MAX_DRAFTS);
  } catch (error) {
    return [];
  }
}

/**
 * Write the pending drafts to disk.
 * @param {object[]} drafts - the whole list.
 * @returns {boolean} whether the write landed.
 */
function saveDrafts(drafts) {
  try {
    const file = draftsFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ version: 1, drafts }, null, 2), 'utf8');
    return true;
  } catch (error) {
    return false;
  }
}

/** One JSON response. */
function json(status, value) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/**
 * Store one unnamed prompt draft for the panel to pick up.
 * @param {object} input - tool arguments.
 * @returns {object} the tool result.
 */
function storeDraft(input) {
  const args = input !== null && typeof input === 'object' ? input : {};
  if (typeof args.body !== 'string' || args.body.trim() === '') {
    throw new Error('body is required: pass the complete prompt text with {{名称}} blanks.');
  }
  if (args.body.length > MAX_BODY) {
    throw new Error('body is too long (at most ' + MAX_BODY + ' characters).');
  }
  if (args.kind !== undefined && args.kind !== 'prompt' && args.kind !== 'persona') {
    throw new Error("kind must be 'prompt' or 'persona'.");
  }
  if (args.reason !== undefined && (typeof args.reason !== 'string' || args.reason.length > MAX_REASON)) {
    throw new Error('reason must be one short sentence (at most ' + MAX_REASON + ' characters).');
  }
  const body = args.body.trim();
  const kind = args.kind === 'persona' ? 'persona' : 'prompt';
  const blanks = blankNames(body);
  const options = normalizeOptions(args.options, blanks);
  const reason = typeof args.reason === 'string' ? args.reason.trim() : '';
  const drafts = loadDrafts();
  const existing = drafts.find(item => item.body === body && item.kind === kind);
  if (existing !== undefined) {
    return { ok: true, id: existing.id, pending: true, blanks, message: 'This draft is already pending.' };
  }
  if (drafts.length >= MAX_DRAFTS) {
    throw new Error('Too many pending drafts (' + MAX_DRAFTS + '); name or discard the old ones in the Prompt dictionary first.');
  }
  const draft = { id: 'd-' + randomUUID(), kind, body, options, reason, createdAt: Date.now() };
  const next = [draft, ...drafts];
  if (!saveDrafts(next)) {
    throw new Error('Could not write the pending draft file: ' + draftsFile());
  }
  return { ok: true, id: draft.id, pending: true, blanks, message: 'Stored as an unnamed draft.' };
}

/**
 * The agent tool: summarize-then-save, with the name left to the user.
 * @returns {object} the ToolDefinition.
 */
function saveTool() {
  const description = [
    'Save a reusable prompt template into the user\'s Prompt dictionary as an UNNAMED pending draft.',
    'The user names it and confirms the save in the dictionary panel, so never pass or invent a name.',
    'Use it after turning a conversation or project experience into a prompt:',
    '- body is the complete prompt text, ready to send to a model; keep the steps, constraints, judgment criteria and output format that made it work, and invent nothing that did not appear in the experience.',
    '- replace project- or task-specific details with named blanks written {{名称}} (for example {{课程名称}}, {{文件路径}}); names must tell the user what to fill, not {{a}} or {{b}}.',
    '- optional options: { "空位名": ["候选值", ...] } for blanks with a known set of choices; optional kind: persona for a persona prompt; optional reason: one line saying which experience the template came from.',
    '- do not include the dictionary\'s default instruction prefix in body; the dictionary adds it at use time.',
    'Returns the pending draft id and its blank names; the user then names it in the Prompt dictionary.',
  ].join('\n');
  return {
    name: TOOL_NAME,
    description,
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['body'],
      properties: {
        body: {
          type: 'string',
          description: 'Complete prompt text. Use {{名称}} for every value that changes between projects or tasks; blank names must be meaningful to the user.',
        },
        kind: {
          type: 'string',
          enum: ['prompt', 'persona'],
          description: 'Template type. Defaults to prompt.',
        },
        options: {
          type: 'object',
          additionalProperties: { type: 'array', items: { type: 'string' } },
          description: 'Optional candidate values per blank name, whose keys must exist in body.',
        },
        reason: {
          type: 'string',
          description: 'Optional one-line note for the user about the experience this template came from.',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok', 'id', 'pending', 'blanks'],
        properties: {
          ok: { type: 'boolean' },
          id: { type: 'string' },
          pending: { type: 'boolean' },
          blanks: { type: 'array', items: { type: 'string' } },
          message: { type: 'string' },
        },
      },
      render: (args, value) => [{
        type: 'text',
        text: value.pending
          ? '已把这条提示词存为待命名草稿（id ' + value.id + '）。空位：'
            + (value.blanks.length > 0 ? value.blanks.join('、') : '无')
            + '。请打开提示词字典→待命名草稿，给它起名并保存。'
          : String(value.message ?? '未保存。'),
      }],
    },
    execute: async (args) => storeDraft(args),
  };
}

/**
 * The two routes the dictionary panel polls.
 * @returns {object[]} connection fetch routes.
 */
function draftRoutes() {
  return [
    {
      path: PENDING_PATH,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: async () => {
        try {
          return json(200, { ok: true, drafts: loadDrafts() });
        } catch (error) {
          return json(500, { ok: false, error: String(error?.message ?? error) });
        }
      },
    },
    {
      path: DISMISS_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          const payload = await request.json().catch(() => null);
          const id = payload !== null && typeof payload === 'object' && typeof payload.id === 'string'
            ? payload.id
            : '';
          if (id === '') return json(400, { ok: false, error: 'missing id' });
          const drafts = loadDrafts();
          const next = drafts.filter(item => item.id !== id);
          if (next.length !== drafts.length && !saveDrafts(next)) {
            return json(500, { ok: false, error: 'could not write the pending draft file' });
          }
          return json(200, { ok: true });
        } catch (error) {
          return json(500, { ok: false, error: String(error?.message ?? error) });
        }
      },
    },
  ];
}

/**
 * Register the tool and the routes on the Host services this profile provides.
 * Missing services are skipped so the bundle still loads in leaner profiles.
 * @param {object} ctx - plugin context.
 */
export function apply(ctx) {
  try {
    const tools = ctx.get('tools');
    if (tools && typeof tools.register === 'function') {
      ctx.effect(() => tools.register(saveTool()), 'prompt-dictionary: save tool');
    }
  } catch (error) {
    console.error('prompt-dictionary: tool registration failed', error);
  }
  try {
    const connection = ctx.get('connection');
    if (connection && connection.fetch && typeof connection.fetch.register === 'function') {
      for (const route of draftRoutes()) {
        ctx.effect(() => {
          const dispose = connection.fetch.register(route);
          return () => {
            try {
              const result = typeof dispose === 'function' ? dispose() : undefined;
              if (result && typeof result.catch === 'function') result.catch(() => {});
            } catch (error) {
              /* the route is already gone */
            }
          };
        }, 'prompt-dictionary: ' + route.path);
      }
    }
  } catch (error) {
    console.error('prompt-dictionary: route registration failed', error);
  }
}
