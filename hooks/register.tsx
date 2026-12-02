import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Audit, AuditItem, Cache, Proc, Procs, CaveSent, CleanRules, Defaults, Extras, McpInfo, Periods, Row, Savings, Snapshot } from '../types'

const P = 'apocs-optimizer'
const PANE = 'apocs-optimizer'
// The width the panel asks for when it opens; a width you drag it to wins.
const PANE_COLUMNS = 52
const PANE_TITLE = "Apoc's Claude Optimizer"
const snap = atom({ plugin: 'apocs-optimizer', key: 'snap' } as const, null as Snapshot | null, { shape: 'snap-1' })
const servers = atom({ plugin: 'apocs-optimizer', key: 'servers' } as const, [] as string[], { shape: 'servers-1' })
const mcpInfo = atom({ plugin: 'apocs-optimizer', key: 'mcpInfo' } as const, {} as McpInfo, { shape: 'mcpinfo-1' })
const off = atom({ plugin: 'apocs-optimizer', key: 'off' } as const, [] as string[], { shape: 'off-1' })
const threshold = atom({ plugin: 'apocs-optimizer', key: 'threshold' } as const, 0, { shape: 'thr-1' })
const alerted = atom({ plugin: 'apocs-optimizer', key: 'alerted' } as const, 0, { shape: 'al-1' })
const caveman = atom({ plugin: 'apocs-optimizer', key: 'caveman' } as const, 0, { shape: 'cave-1' })
const squeeze = atom({ plugin: 'apocs-optimizer', key: 'squeeze' } as const, false, { shape: 'sq-1' })
const NO_SAVINGS: Savings = { squeeze: 0, compact: 0, mcp: 0, mcpTotal: 0, caveman: 0, guard: 0, tighten: 0, haiku: 0 }
const savings = atom({ plugin: 'apocs-optimizer', key: 'savings' } as const, NO_SAVINGS, { shape: 'savings-2' })
const defaults = atom({ plugin: 'apocs-optimizer', key: 'defaults' } as const, null as Defaults | null, { shape: 'def-1' })
const ready = atom({ plugin: 'apocs-optimizer', key: 'ready' } as const, false, { shape: 'ready-1' })
const turns = atom({ plugin: 'apocs-optimizer', key: 'turns' } as const, 0, { shape: 'turns-1' })
const caveSent = atom({ plugin: 'apocs-optimizer', key: 'caveSent' } as const, { level: 0, turn: -1 } as CaveSent, {
  shape: 'cavesent-1',
})
const composeOk = atom({ plugin: 'apocs-optimizer', key: 'composeOk' } as const, false, { shape: 'compose-1' })
const model = atom({ plugin: 'apocs-optimizer', key: 'model' } as const, '', { shape: 'model-1' })
const menu = atom({ plugin: 'apocs-optimizer', key: 'menu' } as const, '', { shape: 'menu-1' })
const filler = atom({ plugin: 'apocs-optimizer', key: 'filler' } as const, true, { shape: 'filler-1' })
const rewrite = atom({ plugin: 'apocs-optimizer', key: 'rewrite' } as const, true, { shape: 'rewrite-1' })
const shortenModel = atom({ plugin: 'apocs-optimizer', key: 'shortenModel' } as const, 'haiku', { shape: 'smodel-1' })
const squeezeModel = atom({ plugin: 'apocs-optimizer', key: 'squeezeModel' } as const, 'haiku', { shape: 'qmodel-1' })
const names = atom({ plugin: 'apocs-optimizer', key: 'names' } as const, {} as Record<string, string>, { shape: 'names-1' })
const mcpOpen = atom({ plugin: 'apocs-optimizer', key: 'mcpOpen' } as const, false, { shape: 'mcpopen-1' })
const shortenState = atom({ plugin: 'apocs-optimizer', key: 'shortenState' } as const, '', { shape: 'shorten-1' })
const detailsOpen = atom({ plugin: 'apocs-optimizer', key: 'detailsOpen' } as const, false, { shape: 'details-1' })
const mcpGroups = atom({ plugin: 'apocs-optimizer', key: 'mcpGroups' } as const, [] as string[], { shape: 'mcpgroups-2' })
const cooldown = atom({ plugin: 'apocs-optimizer', key: 'cooldown' } as const, 5, { shape: 'cooldown-1' })
const BASE_CLEAN: CleanRules = { ansi: true, repeats: true, tests: true, installs: true, headTail: true }
const BASE_EXTRAS: Extras = {
  bigRead: true,
  bigReadAt: 15000,
  repeatRead: true,
  sumSearch: false,
  sumWeb: false,
  sumMcp: false,
  ignore: true,
  ignoreList: '',
  diffRead: true,
  clean: true,
  cleanRules: BASE_CLEAN,
  loop: true,
}
const extras = atom({ plugin: 'apocs-optimizer', key: 'extras' } as const, BASE_EXTRAS, { shape: 'extras-2' })
// Instruction files, skills, agents and commands sent with every message, from the last breakdown.
const audit = atom({ plugin: 'apocs-optimizer', key: 'audit' } as const, null as Audit | null, { shape: 'audit-1' })
// Leftover Claude and MCP processes from sessions that have ended, from the last scan.
// The preset last applied or saved this session ('' for none), and whether the name box is open.
const activePreset = atom({ plugin: 'apocs-optimizer', key: 'activePreset' } as const, '', { shape: 'preset-1' })
const presetEdit = atom({ plugin: 'apocs-optimizer', key: 'presetEdit' } as const, false, { shape: 'presetedit-1' })
const procs = atom({ plugin: 'apocs-optimizer', key: 'procs' } as const, null as Procs | null, { shape: 'procs-1' })
let closeAllUntil = 0 // Close All needs a second press within 5 s
// How much the context grew (or shrank) over the last turn.
const lastTurn = atom({ plugin: 'apocs-optimizer', key: 'lastTurn' } as const, null as number | null, { shape: 'lastturn-1' })
// What was read, by path and range, so a changed file can be sent as a diff. Text files only, capped.
const readText = new Map<string, string>()
const READ_TEXT_MAX = 400_000
// Failures in a row, by tool and input, for the Loop Detector; and which have been flagged.
const fails = new Map<string, number>()
const loopFlagged = new Set<string>()
const LOOP_AT = 3
// Whole-file reads of an ignored path that were refused, by path.
const ignoreAsked = new Map<string, number>()
// Always ignored when the Ignore List is on: folders and files that are generated, vendored or noise.
const IGNORE_PRESET = [
  'node_modules/', 'dist/', 'build/', 'out/', '.next/', 'coverage/', '__pycache__/', '.venv/', 'venv/', '.git/',
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'Cargo.lock', 'poetry.lock', '*.lock',
  '*.min.js', '*.min.css', '*.map', '*.log',
]
const CLEAN_AT = 4000 // characters of terminal output before cleanup runs
const CLEAN_RULES: { id: keyof CleanRules; name: string; hint: string }[] = [
  { id: 'ansi', name: 'Colour Codes & Progress Bars', hint: 'Strips colour codes, spinners and progress-bar lines.' },
  { id: 'repeats', name: 'Repeated Lines', hint: 'Collapses 3+ identical lines into one with a count.' },
  { id: 'tests', name: 'Passing Tests', hint: 'Drops passing-test lines; failures and the summary stay.' },
  { id: 'installs', name: 'Install Noise', hint: 'Drops download and resolve lines from npm, pip, cargo and apt.' },
  { id: 'headTail', name: 'Long Output: Start & End', hint: 'Over 200 lines: keeps the first 40, last 80 and any error lines between.' },
]
const FULL_MARK = '# full-output'
const cache = atom({ plugin: 'apocs-optimizer', key: 'cache' } as const, null as Cache | null, { shape: 'cache-1' })
// What Claude has read this session, by path and range, for the Repeat Read Guard.
const readLog = new Map<string, { size: number; mtimeMs: number; turn: number; isPassed: boolean }>()
// When a large whole-file read was last refused, by path.
const bigAsked = new Map<string, number>()
const NOT_TEXT = /\.(png|jpe?g|gif|webp|bmp|ico|pdf|ipynb)$/i
const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const periods = atom({ plugin: 'apocs-optimizer', key: 'periods' } as const, { today: 0, week: 0, month: 0 } as Periods, {
  shape: 'periods-1',
})

type Day = { turns: number; peak: number; usd: number; saved?: number; rows: Record<string, number> }

// ---------- Caveman ----------

// Kept short on purpose: each one is sent into the chat and re-read (from cache) every later turn.
const CAVE = [
  '',
  'Style: concise. No padding.',
  'Style: caveman. Clipped fragments, bullets. No articles, filler, hedging, intro, recap, sign-off. Code, paths, numbers, errors exact. E.g. "Fixed null check auth.ts:42. Tests pass."',
  'Style: max caveman. ≤3 lines unless asked. Fragments, symbols (→ ✓ ✗). No intro, outro, explanation. Code, paths, numbers, errors exact. E.g. "auth.ts:42 null → fixed ✓"',
]
const CAVE_NAMES = ['Off', 'Light', 'Heavy', 'Max']
const CAVE_HINTS = ['Normal replies', '~15% shorter', '~45% shorter', '~3 lines, shortest']
/** Rough share of reply text each level cuts; used only for the savings estimate. */
const CAVE_CUT = [0, 0.15, 0.45, 0.65]
/** Turns before the rule is re-sent anyway, by level, so it stays in recent context. Stronger
 * styles drift back to normal prose faster, so they are re-sent more often (~70 tokens each). */
const CAVE_EVERY = [0, 20, 8, 5]
// Reply size (tokens) above which a level counts as drifting; two such replies in a row re-send it.
const CAVE_DRIFT = [0, 0, 250, 90]
const CAVE_DRIFT_GAP = 3 // turns since the last send before drift can re-send it
// Sizes of the last few replies, for drift.
const replySizes: number[] = []
// Rule notes in the chat since the last compact, in tokens: re-read from cache every turn.
let caveInChat = 0
const caveNote = (level: number) =>
  `[ACO user setting] ${CAVE[level]}`
const caveOffNote = '[ACO user setting] Style: normal again.'

const SQUEEZE_AT = 6000 // characters of Bash output before Haiku summarises it

// ---------- Shorten-my-message economics ----------
// All in "Haiku input token" units. Haiku output costs 5× its input. The main model's input costs
// MAIN× Haiku's. A message is paid once as a cache write (1.25×) and then as a cache read (0.1×)
// on every later turn it stays in the chat. Prices are relative, from Anthropic's usual ratios.
const HAIKU_OUT = 5
const REWRITE_PROMPT_TOKENS = 70
const TURNS_KEPT = 10 // turns a message is expected to stay in context before a compact
const mainRatio = (m: string) => (/haiku/i.test(m) ? 1 : /sonnet/i.test(m) ? 3 : 5)
const valueOfCut = (cut: number, m: string) => cut * mainRatio(m) * (1.25 + 0.1 * (TURNS_KEPT - 1))
const rewriteCost = (draft: number, out: number, helper = 'haiku') =>
  (draft + REWRITE_PROMPT_TOKENS + out * HAIKU_OUT) * mainRatio(helper)

// Free, local cleanup of spoken filler: no model call.
function trimFiller(s: string): string {
  return s
    .replace(/\b(?:um+|uh+|erm+|uhm+)\b,?\s*/gi, '')
    .replace(/\byou know what i mean\b\s*\??/gi, '')
    .replace(/,\s*\b(?:you know|i mean|like|basically|or something|or whatever)\b,/gi, ',')
    .replace(/(^|[.!?]\s+)(?:so,?\s+|like,?\s+|i mean,?\s+|basically,?\s+)/gi, '$1')
    .replace(/\blike (?=~?\d)/gi, '~')
    .replace(/\b(\w+)(\s+\1\b)+/gi, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.?!])/g, '$1')
    .replace(/(^|[.!?]\s+)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase())
    .trim()
}

// Guess what share of a draft a Haiku rewrite would cut: filler density, blended with past results.
const FILLER = /\b(?:like|just|actually|really|basically|so|kind of|sort of|i mean|you know|or something|maybe|literally|pretty much|i guess|um+|uh+)\b/gi
function guessCut(text: string, history: number[]): number {
  const words = Math.max(1, text.split(/\s+/).length)
  const share = (text.match(FILLER)?.length ?? 0) / words
  const local = Math.min(0.6, Math.max(0.1, 0.12 + 1.5 * share))
  if (!history.length) return local
  const avg = history.reduce((a, b) => a + b, 0) / history.length
  const w = Math.min(0.7, history.length * 0.14)
  return local * (1 - w) + avg * w
}

// ---------- Helpers ----------

// Local calendar date, YYYY-MM-DD.
const day = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Sums the daily log's savings for today, this week (from Monday) and this month.
async function refreshPeriods($: any) {
  const now = new Date()
  const today = day(now.getTime())
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  const weekFrom = day(monday.getTime())
  const monthFrom = today.slice(0, 8) + '01'
  const p: Periods = { today: 0, week: 0, month: 0 }
  const keys = ((await $.store.keys()) as string[]).filter(x => x.startsWith('day:') && x.slice(4) >= (weekFrom < monthFrom ? weekFrom : monthFrom))
  for (const key of keys) {
    const date = key.slice(4)
    const n = ((await $.store.get(key)) as Day | undefined)?.saved ?? 0
    if (date === today) p.today += n
    if (date >= weekFrom) p.week += n
    if (date >= monthFrom) p.month += n
  }
  await update($, periods, () => p)
}
const short = (n: number, unit: string) => `${n.toFixed(n >= 10 ? 0 : 1).replace(/\.0$/, '')}${unit}`
const k = (n: number) => (n >= 999500 ? short(n / 1e6, 'M') : n >= 1000 ? short(n / 1000, 'k') : `${Math.round(n)}`)
const serverOf = (tool: string) => (tool.startsWith('mcp__') ? tool.split('__')[1] : undefined)
const levelColor = (p: number) => (p >= 85 ? 'error' : p >= 70 ? 'warning' : 'success')
const top = (rows: Record<string, number>, n = 3) =>
  Object.entries(rows).sort((a, b) => b[1] - a[1]).slice(0, n)
const tok = (s: string) => Math.round(s.length / 4)
const usageTokens = (u: any) => (u?.input_tokens ?? 0) + (u?.output_tokens ?? 0)

// MCP servers the Claude app itself runs: hiding them breaks task lists, sessions, panes.
const isAppServer = (s: string) => s.startsWith('ccd_')
const APP_WHY: Record<string, [string, string]> = {
  ccd_turn: ['Task list', 'draws the task list and next-step box under replies'],
  ccd_session: ['Sessions', 'starts and hands off sessions'],
  ccd_session_mgmt: ['Session manager', 'lists, renames and archives sessions'],
  ccd_directory: ['Folders', 'lets Claude move to or ask for a project folder'],
  ccd_view: ['Panes', 'opens the diff, terminal and other panes'],
  ccd_window: ['Window layout', 'split view and the sidebar'],
  ccd_sidebar: ['Sidebar', 'groups, pins and sections'],
  ccd_settings: ['App settings', 'reads and changes Code tab preferences'],
  ccd_pr: ['Pull requests', 'tracks pull request status and CI'],
  ccd_host: ['This computer', 'worktrees, storage and keep-awake'],
  ccd_connectors: ['Connector status', 'reconnects and toggles connectors'],
}
const LABELS: Record<string, string> = {
  Claude_Browser: 'Built-in browser',
  'claude-in-chrome': 'Claude in Chrome',
  visualize: 'Charts and diagrams',
  terminal: 'Terminal panel',
  'scheduled-tasks': 'Scheduled tasks',
  'mcp-registry': 'Connector directory',
  'plugin-authoring': 'Mod tools',
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i
// claude.ai connectors arrive under an id, not a name. The ones known by id get their real name;
// any other is described by the tools it offers.
const CONNECTORS: Record<string, string> = {
  '1a59c906': 'Claude Docs',
  '29882e05': 'Shared live queries',
  '7a9fad4d': 'Claude Meetings',
}
const isUnnamed = (s: string) => UUID.test(s) && !CONNECTORS[s.slice(0, 8).toLowerCase()]
const label = (s: string, sample?: string, found?: Record<string, string>) =>
  LABELS[s] ??
  (UUID.test(s)
    ? (CONNECTORS[s.slice(0, 8).toLowerCase()] ?? found?.[s] ?? `Connector (${sample || s.slice(0, 4)})`)
    : s.replace(/[_-]+/g, ' '))

const savedTotal = (s: Savings) => s.squeeze + s.compact + s.mcpTotal + s.caveman + s.tighten + (s.guard ?? 0) + (s.clean ?? 0) - (s.caveRule ?? 0)

// Records tokens saved: this session (atom), today (day log) and all time (store).
async function addSaved(
  $: any,
  field: 'squeeze' | 'compact' | 'caveman' | 'guard' | 'tighten' | 'mcpTotal' | 'haiku' | 'clean' | 'caveRule',
  n: number,
) {
  if (!n) return
  await update($, savings, s => ({ ...s, [field]: (s[field] ?? 0) + n }))
  if (field === 'haiku' || field === 'caveRule' || n <= 0) return
  const key = `day:${day(Date.now())}`
  const d = ((await $.store.get(key)) as Day | undefined) ?? { turns: 0, peak: 0, usd: 0, rows: {} }
  d.saved = (d.saved ?? 0) + n
  await $.store.set(key, d)
  await $.store.set('savedTotal', (((await $.store.get('savedTotal')) as number | undefined) ?? 0) + n)
  await refreshPeriods($)
}

// The context size at the end of the last main turn, for the band's "last turn" figure.
let turnBase: number | null = null
async function refresh($: any, isTurn: boolean): Promise<Snapshot> {
  const u = await $.session.usage({ breakdown: 'summary' })
  const b = u.context.breakdown
  const rows: Row[] = (b?.categories ?? [])
    .filter((c: any) => c.kind === 'used')
    .map((c: any) => ({ name: c.name, tokens: c.tokens }))
    .sort((a: Row, z: Row) => z.tokens - a.tokens)
  const s: Snapshot = {
    tokens: u.context.tokens ?? b?.totalTokens ?? 0,
    window: u.context.window,
    percent: Math.round(u.context.percent ?? b?.percentage ?? 0),
    rows,
    usd: u.cost?.usd ?? 0,
    autoAt: b?.autoCompactThreshold,
  }
  const prev = await read($, snap)
  await update($, snap, () => s)
  if (b) {
    const items: AuditItem[] = [
      ...(b.memoryFiles ?? []).map((m: any) => ({ name: shortPath(m.path), path: String(m.path), kind: 'Instructions file', tokens: m.tokens })),
      ...(b.skills ? [{ name: `Skill list (${b.skills.includedSkills} skills)`, kind: 'Skills', tokens: b.skills.tokens }] : []),
      ...((b.agents ?? []).length
        ? [{ name: `Agent list (${b.agents.length} agents)`, kind: 'Agents', tokens: b.agents.reduce((n: number, a: any) => n + a.tokens, 0) }]
        : []),
      ...(b.slashCommands ? [{ name: `Command list (${b.slashCommands.includedCommands})`, kind: 'Commands', tokens: b.slashCommands.tokens }] : []),
    ].sort((x, y) => y.tokens - x.tokens)
    const skills = (b.skills?.skillFrontmatter ?? []).map((x: any) => ({
      name: String(x.name),
      plugin: x.pluginName ? String(x.pluginName) : undefined,
      source: String(x.source ?? ''),
      tokens: Number(x.tokens) || 0,
    }))
    const next: Audit = { items, total: items.reduce((n, x) => n + x.tokens, 0), skills }
    if (JSON.stringify(next) !== JSON.stringify(await read($, audit))) await update($, audit, () => next)
  }
  if (!isTurn) {
    if (turnBase === null) turnBase = s.tokens
    return s
  }
  const base = turnBase ?? prev?.tokens
  if (base !== undefined) await update($, lastTurn, () => s.tokens - base)
  turnBase = s.tokens

  // Daily log: plain data in the store; no model tokens spent.
  const key = `day:${day(Date.now())}`
  const d = ((await $.store.get(key)) as Day | undefined) ?? { turns: 0, peak: 0, usd: 0, rows: {} }
  const lastUsd = ((await $.store.get('lastUsd')) as number | undefined) ?? 0
  d.turns += 1
  d.peak = Math.max(d.peak, s.tokens)
  d.usd += s.usd >= lastUsd ? s.usd - lastUsd : s.usd
  for (const r of rows) d.rows[r.name] = Math.max(d.rows[r.name] ?? 0, r.tokens)
  await $.store.set(key, d)
  await $.store.set('lastUsd', s.usd)
  return s
}

// Auto-compact cannot run from inside the turn-end hook: work started there is dropped when the
// hook returns. The hook only raises this flag; a timer started at session start does the compact
// once no turn is running.
let wantCompact = false
let isCompacting = false
let isTurnRunning = false
let stopAutoTimer: (() => void) | null = null
let lastScan = 0
let toldCount = 0 // leftovers already mentioned in a toast, so a repeat scan does not nag
function startAutoTimer($: any) {
  stopAutoTimer?.()
  stopAutoTimer = $.clock.every(4000, () => {
    // Leftover processes: scanned once soon after the session starts, then every 30 minutes.
    if (Date.now() - lastScan > 30 * 60e3) {
      lastScan = Date.now()
      void scanProcs($).then(p => {
        const mb = p.list.reduce((n, x) => n + x.mb, 0)
        const isNew = p.list.length > toldCount
        toldCount = p.list.length
        if (isNew) $.ui.toast(`Found ${p.list.length} leftover Claude/MCP process${p.list.length === 1 ? '' : 'es'} using ~${mb} MB. Close them in the optimizer panel.`)
      })
    }
    if (!wantCompact || isCompacting || isTurnRunning) return
    wantCompact = false
    isCompacting = true
    void compact($, true)
      .catch((err: unknown) => $.ui.toast(`Auto-compact failed: ${err instanceof Error ? err.message : String(err)}`))
      .finally(() => {
        isCompacting = false
      })
  })
}

// Set while a compact was handed to the app as a /compact prompt: the context size before it,
// so the saving can be counted when that turn ends.
let pendingCompactBefore: number | null = null

async function afterCompact($: any, before: number) {
  readLog.clear()
  readText.clear()
  caveInChat = 0
  replySizes.length = 0
  await $.store.set('lastCompactAt', Date.now())
  await update($, alerted, () => 0)
  await update($, caveSent, () => ({ level: 0, turn: -1 })) // the summary may drop the rule: send it again
  const after = (await refresh($, false)).tokens
  await addSaved($, 'compact', before - after)
  $.ui.toast(`Compacted: freed ~${k(Math.max(0, before - after))} tokens`)
}

async function compact($: any, keepPlan: boolean) {
  $.ui.toast('Compacting…')
  const before = (await refresh($, false)).tokens
  const instructions = keepPlan ? 'Keep the current plan, open tasks, decisions and file paths in full.' : ''
  await $.store.set('lastCompactTry', Date.now())
  try {
    await $.session.compact(instructions ? { instructions } : undefined)
  } catch {
    // In the desktop app (an SDK session) a plugin cannot compact directly: it runs the /compact
    // command instead, which compacts as its own turn once the session is idle.
    pendingCompactBefore = before
    await $.command.run({ command: 'compact', args: instructions })
    return
  }
  await afterCompact($, before)
}

// ---------- Settings (this session) and defaults (new sessions) ----------

async function setOff($: any, list: string[]) {
  // tool.list is not cached, so the next request already sees the change; no invalidate needed
  // (the engine refuses `$.ui.invalidate('tool.list')` and shows a notice in the terminal).
  await update($, off, () => list)
  const s = await read($, snap)
  if (s) $.ui.toast(`Tool list changed: your next message re-caches the chat (~${k(s.tokens)} tokens at full price, once).`)
}

async function setCaveman($: any, level: number) {
  await update($, caveman, () => level)
  $.ui.invalidate('prompt.section')
  $.ui.toast(level ? `Caveman ${CAVE_NAMES[level]}: applies from your next message` : 'Caveman off from your next message')
}

async function setThreshold($: any, t: number) {
  await update($, threshold, () => t)
}

async function setSqueeze($: any, isOn: boolean) {
  await update($, squeeze, () => isOn)
}

const BASE: Defaults = {
  caveman: 0,
  squeeze: false,
  threshold: 0,
  off: [],
  filler: true,
  rewrite: true,
  shortenModel: 'haiku',
  squeezeModel: 'haiku',
  cooldown: 5,
  extras: BASE_EXTRAS,
}
// Helper models: the aliases follow the newest of each family; the full ids pin a version.
const MODELS = [
  { v: 'claude-haiku-4-5', label: 'Haiku 4.5' },
  { v: 'haiku', label: 'Haiku 5.5 (default)' },
  { v: 'claude-sonnet-4-5', label: 'Sonnet 4.5' },
  { v: 'sonnet', label: 'Sonnet 5.5' },
  { v: 'opus', label: 'Opus 5.5' },
]
const modelName = (v: string) => (MODELS.find(o => o.v === v)?.label.replace(' (default)', '') ?? v.charAt(0).toUpperCase() + v.slice(1))

async function current($: any): Promise<Defaults> {
  return {
    caveman: await read($, caveman),
    squeeze: await read($, squeeze),
    threshold: await read($, threshold),
    off: [...(await read($, off))].sort(),
    filler: await read($, filler),
    rewrite: await read($, rewrite),
    shortenModel: await read($, shortenModel),
    squeezeModel: await read($, squeezeModel),
    cooldown: await read($, cooldown),
    extras: await read($, extras),
  }
}

async function saveDefaults($: any) {
  const d = await current($)
  await $.store.set('defaults', d)
  await update($, defaults, () => d)
  $.ui.toast('Saved. New sessions start with these settings.')
}

async function applyDefaults($: any, d: Defaults) {
  await update($, caveman, () => d.caveman)
  await update($, squeeze, () => d.squeeze)
  await update($, threshold, () => d.threshold)
  await update($, off, () => d.off)
  await update($, filler, () => d.filler)
  await update($, rewrite, () => d.rewrite)
  await update($, shortenModel, () => d.shortenModel)
  await update($, squeezeModel, () => d.squeezeModel)
  await update($, cooldown, () => d.cooldown)
  await update($, extras, () => ({ ...BASE_EXTRAS, ...(d.extras ?? {}), cleanRules: { ...BASE_CLEAN, ...(d.extras?.cleanRules ?? {}) } }))
}

// ---------- Presets ----------
const PRESET_MAX = 20 // characters in a preset name

async function savePreset($: any, raw: string) {
  const name = raw.replace(/\s+/g, ' ').trim()
  if (!name) {
    $.ui.toast('Type a name for the preset first.')
    return
  }
  if (name.length > PRESET_MAX) {
    $.ui.toast(`Preset names are ${PRESET_MAX} characters at most (that one is ${name.length}).`)
    return
  }
  const all = ((await $.store.get('presets')) as Record<string, Defaults> | undefined) ?? {}
  const isUpdate = name in all
  all[name] = await current($)
  await $.store.set('presets', all)
  await update($, activePreset, () => name)
  await update($, presetEdit, () => false)
  $.ui.toast(isUpdate ? `Preset "${name}" updated.` : `Saved preset "${name}".`)
}

async function applyPreset($: any, name: string) {
  if (!name) return
  const all = ((await $.store.get('presets')) as Record<string, Defaults> | undefined) ?? {}
  const p = all[name]
  if (!p) return
  await applyDefaults($, { ...BASE, ...p, off: [...(p.off ?? [])] })
  await update($, activePreset, () => name)
  $.ui.toast(`Preset "${name}" applied for this session.`)
}

let deleteArmed = { name: '', until: 0 } // Delete needs a second press within 5 s
async function deletePreset($: any, name: string) {
  if (deleteArmed.name !== name || Date.now() > deleteArmed.until) {
    deleteArmed = { name, until: Date.now() + 5000 }
    $.ui.toast(`Press Delete again within 5 s to delete preset "${name}".`)
    return
  }
  deleteArmed = { name: '', until: 0 }
  const all = ((await $.store.get('presets')) as Record<string, Defaults> | undefined) ?? {}
  delete all[name]
  await $.store.set('presets', all)
  await update($, activePreset, () => '')
  $.ui.toast(`Deleted preset "${name}".`)
}

async function loadDefaults($: any): Promise<Defaults> {
  const stored = (await $.store.get('defaults')) as Partial<Defaults> | undefined
  // Settings added in a later version fall back to their built-in value.
  if (stored) return { ...BASE, ...stored, off: [...(stored.off ?? [])].sort(), extras: { ...BASE_EXTRAS, ...(stored.extras ?? {}) } }
  // First run after the update: the old per-setting keys become the defaults.
  return {
    ...BASE,
    caveman: ((await $.store.get('caveman')) as number | undefined) ?? 0,
    squeeze: ((await $.store.get('squeeze')) as boolean | undefined) ?? false,
    threshold: ((await $.store.get('threshold')) as number | undefined) ?? 0,
    off: [...(((await $.store.get('off')) as string[] | undefined) ?? [])].sort(),
  }
}

const same = (a: Defaults | null, b: Defaults) =>
  !!a &&
  a.caveman === b.caveman &&
  a.squeeze === b.squeeze &&
  a.threshold === b.threshold &&
  a.off.join() === b.off.join() &&
  a.filler === b.filler &&
  a.rewrite === b.rewrite &&
  a.shortenModel === b.shortenModel &&
  a.squeezeModel === b.squeezeModel &&
  a.cooldown === b.cooldown &&
  JSON.stringify({ ...BASE_EXTRAS, ...(a.extras ?? {}) }) === JSON.stringify(b.extras)

// ---------- Shorten Prompt ----------

let forceUntil = 0 // a second tap within 15 s runs the rewrite even when it looks unprofitable
let isShortenCancelled = false
// What Undo puts back: the prompt as it was before shortening, and the saving that was counted.
let undo: { text: string; saved: number } | null = null

async function rememberUndo($: any, text: string, saved: number) {
  undo = { text, saved }
  await update($, shortenState, () => 'done')
}

function cancelShorten($: any) {
  isShortenCancelled = true
  void update($, shortenState, () => '')
  $.ui.toast('Shortening cancelled. Your prompt is unchanged.')
}

async function undoShorten($: any) {
  const u = undo
  undo = null
  await update($, shortenState, () => '')
  if (!u) return
  const filled = await $.prompt.fill({ text: u.text, mode: 'replace' })
  if (!filled.isFilled) {
    $.ui.toast('Could not restore: the prompt box was not available')
    return
  }
  await addSaved($, 'tighten', -u.saved)
  $.ui.toast('Restored your original prompt.')
}

async function tighten($: any) {
  try {
    const box = await $.prompt.read()
    const draft: string = typeof box?.text === 'string' ? box.text : ''
    if (draft.trim().length < 40) {
      $.ui.toast(`Message is short (${draft.trim().length} chars). Nothing worth shortening.`)
      return
    }
    const isFillerOn = await read($, filler)
    const isRewriteOn = await read($, rewrite)
    const helper = await read($, shortenModel)
    if (!isFillerOn && !isRewriteOn) {
      $.ui.toast("Both shorten steps are off. Turn one on in Apoc's Claude Optimizer (/aco).")
      return
    }

    // Step 1, free: strip spoken filler locally (when that setting is on).
    const local = isFillerOn ? trimFiller(draft) : draft
    const freeCut = Math.max(0, tok(draft) - tok(local))
    const keepFree = async () => {
      if (freeCut > 0) {
        await $.prompt.fill({ text: local, mode: 'replace' })
        await addSaved($, 'tighten', freeCut)
        await rememberUndo($, draft, freeCut)
      }
    }
    if (!isRewriteOn) {
      await keepFree()
      $.ui.toast(freeCut > 0 ? `Removed filler words: −${k(freeCut)} tokens, no model used.` : 'No filler words found. The AI rewrite is off.')
      return
    }

    // Step 2, paid: is a rewrite of what is left likely to pay for itself?
    const m = await read($, model)
    const history = (((await $.store.get('tightenHistory')) as number[] | undefined) ?? []).slice(-10)
    const D = tok(local)
    const guess = guessCut(local, history)
    const expCut = D * guess
    const expValue = valueOfCut(expCut, m)
    const expCost = rewriteCost(D, D - expCut, helper)
    const isForced = Date.now() < forceUntil
    forceUntil = 0

    if (!isForced && expValue < expCost) {
      await keepFree()
      forceUntil = Date.now() + 15000
      $.ui.toast(
        `${freeCut > 0 ? `Removed filler for free (−${k(freeCut)} tokens). ` : ''}` +
          `A ${modelName(helper)} rewrite would likely cut ~${k(expCut)} tokens but cost ~${(expCost / Math.max(1, expValue)).toFixed(1)}× what that saves, so it was skipped. Tap again within 15 s to run it anyway.`,
      )
      return
    }

    $.ui.toast(`Shortening prompt with ${modelName(helper)}…`)
    isShortenCancelled = false
    await update($, shortenState, () => 'busy')
    const r = await $.model.complete({
      model: helper,
      prompt:
        'Rewrite this message to the same request, as short as possible. Keep every file path, name, number, code, error text and instruction. Remove rambling, repeats and filler. Output only the rewritten message.\n\n' +
        local,
    })
    if (isShortenCancelled) {
      await addSaved($, 'haiku', usageTokens(r.usage))
      return
    }
    await update($, shortenState, () => '')
    if (!r.isAnswered || !r.text.trim()) {
      await keepFree()
      $.ui.toast(`${modelName(helper)} gave no answer; kept the free cleanup only.`)
      return
    }
    const out = r.text.trim()
    const spent = usageTokens(r.usage)
    await addSaved($, 'haiku', spent)
    const cut = Math.max(0, tok(local) - tok(out))
    const filled = await $.prompt.fill({ text: out, mode: 'replace' })
    if (!filled.isFilled) {
      $.ui.toast('Shortened, but the prompt box was not available')
      return
    }
    await addSaved($, 'tighten', freeCut + cut)
    await rememberUndo($, draft, freeCut + cut)
    await $.store.set('tightenHistory', [...history, D ? cut / D : 0].slice(-10))

    const value = valueOfCut(freeCut + cut, m)
    const cost = rewriteCost(r.usage?.input_tokens ?? D + REWRITE_PROMPT_TOKENS, r.usage?.output_tokens ?? tok(out), helper)
    const verdict = value >= cost ? 'worth it' : `not worth it (cost ~${(cost / Math.max(1, value)).toFixed(1)}× the saving)`
    $.ui.toast(
      `Shortened by ~${k(freeCut + cut)} tokens (${k(tok(draft))} → ${k(tok(out))}), using ${k(spent)} ${modelName(helper)} tokens: ${verdict}. Review, then send.`,
    )
  } catch (err) {
    $.ui.toast(`Shorten failed: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    if ((await read($, shortenState)) === 'busy') await update($, shortenState, () => '')
  }
}

// Works out a readable name for connectors that arrive under an id only: one small Haiku call
// each, from the tools it offers. The answer is stored, so each connector is named once, ever.
let isNaming = false
async function nameServers($: any, isForced = false) {
  if (isNaming) return
  isNaming = true
  try {
    const info = await read($, mcpInfo)
    const have = await read($, names)
    const todo = Object.keys(info)
      .filter(s => isUnnamed(s) && (isForced || !have[s]))
      .slice(0, 6)
    if (!todo.length) {
      if (isForced) $.ui.toast('Every connector already has a name.')
      return
    }
    if (isForced) $.ui.toast(`Working out ${todo.length} connector name${todo.length > 1 ? 's' : ''}…`)
    const out = { ...have }
    for (const s of todo) {
      const r = await $.model.complete({
        model: 'haiku',
        prompt:
          'These are the tools of one connector (an MCP server). Reply with only the product or service it most likely is, in 1 to 3 words, no punctuation, no explanation.\n\nTools: ' +
          (info[s]?.hint || info[s]?.sample || s),
      })
      await addSaved($, 'haiku', usageTokens(r.usage))
      const name = r.isAnswered ? r.text.trim().split('\n')[0].replace(/["'.]/g, '').slice(0, 32) : ''
      if (name) out[s] = name
    }
    await update($, names, () => out)
    await $.store.set('names', out)
    if (isForced) $.ui.toast('Connector names updated.')
  } catch {
    // Left under their ids; the button tries again.
  } finally {
    isNaming = false
  }
}

// Summarizes one long tool output with the chosen summary model; undefined when it gave no answer.
async function summarize($: any, kind: string, about: string, text: string, keep: string) {
  const helper = await read($, squeezeModel)
  const m = await $.model.complete({
    model: helper,
    prompt: `Summarise these ${kind} for a coding agent in at most 20 lines. ${keep} Drop repetition and boilerplate.\n\nSource: ${about}\n\n${text.slice(0, 60000)}`,
  })
  await addSaved($, 'haiku', usageTokens(m.usage))
  if (!m.isAnswered || !m.text.trim()) return undefined
  const out = `[Apoc's Optimizer: ${k(text.length / 4)} tokens of ${kind} summarized by ${modelName(helper)}; ask again more narrowly for detail]\n${m.text.trim()}`
  await addSaved($, 'squeeze', Math.round((text.length - out.length) / 4))
  return out
}

// ---------- Ignore List ----------
// A pattern ending in / is a folder anywhere in the path; one with * matches the file name; any
// other matches a file or folder name exactly.
function ignoreRule(p: string): ((path: string) => boolean) | null {
  const t = p.trim().replace(/\\/g, '/')
  if (!t) return null
  if (t.endsWith('/')) {
    const dir = t.replace(/^\/+|\/+$/g, '')
    return path => `/${path}/`.includes(`/${dir}/`)
  }
  if (t.includes('*')) {
    const re = new RegExp(`^${t.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')}$`, 'i')
    return path => re.test(path.split('/').pop() ?? '')
  }
  return path => path.split('/').includes(t)
}
function ignoredBy(path: string, extra: string): string | undefined {
  const p = path.replace(/\\/g, '/')
  const all = [...IGNORE_PRESET, ...extra.split(/[,\n]/)]
  return all.find(x => ignoreRule(x)?.(p))?.trim()
}

// Drops ignored paths from a Grep or Glob result. Left alone when the search itself points into an
// ignored place (then Claude asked for it on purpose). Returns the same object when nothing changed.
function searchIgnored(r: any, x: Extras, scope: string): any {
  if (!x.ignore || r.deny !== undefined || r.isError) return r
  const res = r.result as any
  if (!res || typeof res !== 'object') return r
  if (scope.trim() && scope.split(/\s+/).some(s => s && ignoredBy(s.replace(/\*+/g, 'x'), x.ignoreList))) return r
  const pathOf = (line: string) => line.match(/^(.*?)[:-]\d+[:-]/)?.[1] ?? line.match(/^(.*?):\d+$/)?.[1] ?? line
  const keepFile = (f: string) => !ignoredBy(f, x.ignoreList)
  const files: string[] | undefined = Array.isArray(res.filenames) ? res.filenames : undefined
  const keptFiles = files?.filter(keepFile)
  const lines: string[] | undefined = typeof res.content === 'string' ? res.content.split('\n') : undefined
  const keptLines = lines?.filter(l => !l.trim() || keepFile(pathOf(l)))
  const cutFiles = (files?.length ?? 0) - (keptFiles?.length ?? 0)
  const cutLines = (lines?.length ?? 0) - (keptLines?.length ?? 0)
  if (!cutFiles && !cutLines) return r
  const note = `[Apoc's Optimizer: hid ${cutFiles || cutLines} ${cutFiles ? 'files' : 'lines'} that match the ignore list (generated, vendored or noise). Search that folder directly if you need them.]`
  const next: any = { ...res }
  if (keptFiles) {
    next.filenames = keptFiles
    if (typeof res.numFiles === 'number') next.numFiles = keptFiles.length
  }
  if (keptLines) {
    next.content = [note, ...keptLines].join('\n')
    if (typeof res.numLines === 'number') next.numLines = keptLines.length + 1
  } else if (keptFiles) next.filenames = [...keptFiles, note]
  return { result: next }
}

// ---------- Clean Terminal Output ----------
const ERRORISH = /\b(error|fail(ed|ure|ing)?|exception|traceback|panic|fatal|warn(ing)?|denied|not found|cannot|undefined)\b|✗|✖|✘|×/i
const PASSING = /^\s*(✓|✔|√|\[PASS\]|PASS\s|ok \d+\b)|\bPASSED\b|^\s*\.{4,}\s*$/
const INSTALL_NOISE =
  /^\s*(npm (http|timing|sill|verb)|Downloading|Downloaded|Resolving|Fetching|Collecting|Using cached|Requirement already satisfied|Progress:|Unpacking|Get:\d|Hit:\d|Reading package lists|Building dependency tree|Reading state information|Preparing to unpack|Selecting previously unselected|Setting up|Processing triggers|Already up to date|Updating crates\.io|Locking \d|Adding \S+ v\d|Downloaded \d)/i
const PROGRESS = /^\s*(\S+\s+)?[\[(]?[=#>\-.\s█▓▒░■□⣿⣀]{8,}[\])]?\s*\d{1,3}(\.\d+)?\s*%|^\s*[⠁-⣿|/\\-]\s*$|^\s*\d{1,3}(\.\d+)?%\s*$/

type Cleaned = { text: string; rules: string[] }
function cleanOutput(text: string, r: CleanRules): Cleaned {
  const used = new Set<string>()
  let lines = text.split('\n')
  if (r.ansi) {
    const before = text.length
    lines = lines
      .map(l => l.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g, ''))
      .map(l => (l.includes('\r') ? (l.split('\r').filter(x => x.trim()).pop() ?? '') : l))
      .filter(l => !PROGRESS.test(l))
    if (lines.join('\n').length < before) used.add('colour codes and progress bars')
  }
  if (r.tests) {
    const kept = lines.filter(l => !PASSING.test(l) || ERRORISH.test(l))
    if (kept.length < lines.length) used.add(`${lines.length - kept.length} passing tests`)
    lines = kept
  }
  if (r.installs) {
    const kept = lines.filter(l => !INSTALL_NOISE.test(l) || ERRORISH.test(l))
    if (kept.length < lines.length) used.add('install progress')
    lines = kept
  }
  if (r.repeats) {
    const out: string[] = []
    for (let i = 0; i < lines.length; ) {
      let j = i + 1
      while (j < lines.length && lines[j]!.trim() === lines[i]!.trim()) j++
      if (j - i >= 3) {
        out.push(`${lines[i]}  (repeated ${j - i}×)`)
        used.add('repeated lines')
      } else out.push(...lines.slice(i, j))
      i = j
    }
    lines = out
  }
  if (r.headTail && lines.length > 200) {
    const head = lines.slice(0, 40)
    const tail = lines.slice(-80)
    const middle = lines.slice(40, -80)
    const errs = middle.filter(l => ERRORISH.test(l)).slice(0, 40)
    const cut = middle.length - errs.length
    lines = [...head, `… ${cut} lines cut${errs.length ? `, ${errs.length} error/warning lines from them kept below` : ''} …`, ...errs, ...(errs.length ? ['…'] : []), ...tail]
    used.add('the middle of long output')
  }
  return { text: lines.join('\n'), rules: [...used] }
}

// ---------- Diff on Re-read ----------
// One hunk between the first and last changed line; undefined when the change is too big to be
// worth it, so the full file goes instead.
function diffText(oldText: string, newText: string): string | undefined {
  const a = oldText.split('\n')
  const b = newText.split('\n')
  let start = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  let endA = a.length - 1
  let endB = b.length - 1
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--
    endB--
  }
  const removed = a.slice(start, endA + 1)
  const added = b.slice(start, endB + 1)
  const size = removed.length + added.length
  if (size === 0) return undefined
  if (size > 300 || size > b.length * 0.4) return undefined
  const ctx = 3
  const before = b.slice(Math.max(0, start - ctx), start).map(l => `  ${l}`)
  const after = b.slice(endB + 1, endB + 1 + ctx).map(l => `  ${l}`)
  return [
    `@@ lines ${start + 1}-${start + removed.length} before → ${start + 1}-${start + added.length} now (${b.length} lines in all) @@`,
    ...before,
    ...removed.map(l => `- ${l}`),
    ...added.map(l => `+ ${l}`),
    ...after,
  ].join('\n')
}

// ---------- Leftover processes ----------
// A leftover is a Claude, MCP server or helper process (node, python, uv, bun, deno, claude) whose
// command line names claude, MCP or anthropic, and whose parent has exited: its session is gone but
// it still holds memory. Live sessions and their servers always have a living parent, so they are
// never listed. Nothing is closed without a press in the panel.
const WIN_SCAN = `
$all = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,WorkingSetSize,CreationDate
$by = @{}; foreach ($p in $all) { $by[[int]$p.ProcessId] = $p }
$names = 'node.exe','claude.exe','python.exe','pythonw.exe','uv.exe','uvx.exe','bun.exe','deno.exe'
# This session's own chain, never listed.
$mine = @{}; $i = $PID; while ($i -and $by[[int]$i] -and -not $mine[[int]$i]) { $mine[[int]$i] = $true; $i = $by[[int]$i].ParentProcessId }
$now = Get-Date
$out = foreach ($p in $all) {
  if (-not $p.Name -or $names -notcontains $p.Name.ToLower()) { continue }
  if ($mine[[int]$p.ProcessId]) { continue }
  if (-not $p.CommandLine -or $p.CommandLine -notmatch 'claude|mcp|modelcontextprotocol|anthropic') { continue }
  # The Claude desktop app and its Electron helpers are never leftovers.
  if ($p.CommandLine -match '\\\\WindowsApps\\\\Claude_|\\\\AnthropicClaude\\\\|\\\\Programs\\\\Claude\\\\|--type=') { continue }
  $par = $by[[int]$p.ParentProcessId]
  if ($par -and $par.CreationDate -le $p.CreationDate) { continue }
  [pscustomobject]@{ pid = [int]$p.ProcessId; name = $p.Name; mb = [math]::Round($p.WorkingSetSize / 1MB); ageH = [math]::Round(($now - $p.CreationDate).TotalHours, 1); cmd = $p.CommandLine.Substring(0, [math]::Min(240, $p.CommandLine.Length)) }
}
ConvertTo-Json -Compress -InputObject @($out)
`
const PROC_NAMES = /^(node|claude|python[\d.]*|pythonw|uv|uvx|bun|deno)(\.exe)?$/i
const PROC_CMD = /claude|mcp|modelcontextprotocol|anthropic/i
// ps elapsed time, [[dd-]hh:]mm:ss, in hours.
const etimeHours = (t: string) => {
  const [d, rest] = t.includes('-') ? t.split('-') : ['0', t]
  const parts = (rest ?? '').split(':').map(Number).reverse()
  return Math.round(((Number(d) * 86400 + (parts[0] ?? 0) + (parts[1] ?? 0) * 60 + (parts[2] ?? 0) * 3600) / 3600) * 10) / 10
}

async function scanProcs($: any): Promise<Procs> {
  let list: Proc[] = []
  try {
    const r = await $.process.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', WIN_SCAN], { timeoutMs: 30000 })
    if (r.exitCode !== 0) throw new Error(r.stderr || 'scan failed')
    const parsed = JSON.parse(r.stdout.trim() || '[]')
    list = (Array.isArray(parsed) ? parsed : [parsed]).filter(Boolean)
  } catch (winErr) {
    try {
      // macOS and Linux: an orphan is re-parented to pid 1.
      const r = await $.process.run(['ps', '-axo', 'pid=,ppid=,rss=,etime=,comm=,args='], { timeoutMs: 15000 })
      for (const line of r.stdout.split('\n')) {
        const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(.*)$/)
        if (!m) continue
        const [, pid, ppid, rss, et, comm, args] = m
        const name = (comm ?? '').split('/').pop() ?? ''
        if (ppid !== '1' || !PROC_NAMES.test(name) || !PROC_CMD.test(args ?? '')) continue
        if (/Claude\.app\/|--type=/.test(args ?? '')) continue // the desktop app and its helpers
        list.push({ pid: Number(pid), name, mb: Math.round(Number(rss) / 1024), ageH: etimeHours(et ?? '0:0'), cmd: (args ?? '').slice(0, 240) })
      }
    } catch {
      return { at: Date.now(), list: [], error: winErr instanceof Error ? winErr.message.slice(0, 120) : 'scan failed' }
    }
  }
  const next: Procs = { at: Date.now(), list: list.sort((a, b) => b.mb - a.mb) }
  await update($, procs, () => next)
  return next
}

// Closes leftovers by pid, but only ones a fresh scan still lists (a pid may have been reused).
async function closeProcs($: any, pids: number[]) {
  const fresh = await scanProcs($)
  const still = fresh.list.filter(p => pids.includes(p.pid))
  let closed = 0
  let freed = 0
  for (const p of still) {
    try {
      const r = await $.process.run(['taskkill', '/PID', String(p.pid), '/T', '/F'], { timeoutMs: 15000 })
      if (r.exitCode === 0) {
        closed++
        freed += p.mb
        continue
      }
    } catch {
      // not Windows
    }
    try {
      const r = await $.process.run(['kill', '-TERM', String(p.pid)], { timeoutMs: 5000 })
      if (r.exitCode === 0) {
        closed++
        freed += p.mb
      }
    } catch {
      // already gone
    }
  }
  await scanProcs($)
  $.ui.toast(closed ? `Closed ${closed} leftover process${closed === 1 ? '' : 'es'}, freeing ~${freed} MB.` : 'Nothing was closed: they had already exited.')
}

const shortPath = (p: string) => p.replace(/\\/g, '/').split('/').slice(-2).join('/')

// Puts a request into the prompt box for the user to review and send; nothing is sent by itself.
async function suggest($: any, text: string) {
  const r = await $.prompt.fill({ text, mode: 'replace' })
  $.ui.toast(r?.isFilled === false ? 'Could not fill the prompt box.' : 'Request is in your prompt box. Review it, then send.')
}
const trimAsk = (path: string, tokens: number) =>
  `Review ${path} (~${k(tokens)} tokens, sent with every message) and suggest cuts: duplicated, outdated, wordy or rarely needed parts, and anything better moved into a skill that loads on demand. Show me the proposed changes before editing anything.`
const skillAsk = (name: string, tokens: number) =>
  `The skill "${name}" has a ~${tokens}-token description that is sent with every message. Find its SKILL.md and propose a shorter frontmatter description (one or two sentences) that keeps the trigger phrases it needs. Show me the change before editing.`
const ago = (t: number) => {
  const h = (Date.now() - t) / 36e5
  return h < 1 ? 'in the last hour' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`
}

// One time: brings over what the plugin kept when it was called token-optimizer (saved defaults,
// daily log, totals, skill use). Keys already set under the new name are left as they are.
async function migrateStore($: any) {
  if (await $.store.get('migratedFromTokenOptimizer')) return
  try {
    const dir = `${$.plugin.root}/../../plugins/store`
    const old = (await $.fs.list(dir)).find((f: any) => f.kind === 'file' && /^token-optimizer_.*\.json$/.test(f.name))
    if (old) {
      const data = JSON.parse(await $.fs.read(`${dir}/${old.name}`)) as Record<string, unknown>
      const have = new Set((await $.store.keys()) as string[])
      for (const [key, value] of Object.entries(data)) if (!have.has(key)) await $.store.set(key, value)
    }
  } catch {
    // Nothing to bring over.
  }
  await $.store.set('migratedFromTokenOptimizer', Date.now())
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'aco', description: "Open Apoc's Claude Optimizer" })
    await migrateStore($)
    const d = await loadDefaults($)
    await update($, defaults, () => d)
    // A hot reload runs session.start again: keep this session's own settings then.
    if (!(await read($, ready))) {
      await applyDefaults($, d)
      await update($, ready, () => true)
    }

    // Once a day: summarise yesterday in code and show it as a toast.
    const y = day(Date.now() - 864e5)
    if ((await $.store.get('reported')) !== y) {
      const dd = (await $.store.get(`day:${y}`)) as Day | undefined
      if (dd) {
        const t = top(dd.rows).map(([n, v]) => `${n} ${k(v)}`).join(', ')
        $.ui.toast(`Yesterday: ${dd.turns} turns, peak ${k(dd.peak)}, $${dd.usd.toFixed(2)}, saved ~${k(dd.saved ?? 0)}. Top: ${t}`)
      }
      await $.store.set('reported', y)
    }
    // The panel opens by itself only on a graphical surface (session.attach below); in the
    // terminal the bar shows and the panel waits for /aco or the Settings chip.
    void refresh($, false)
    if ((await $.store.get('skillTrackSince')) === undefined) await $.store.set('skillTrackSince', Date.now())
    const storedNames = ((await $.store.get('names')) as Record<string, string> | undefined) ?? {}
    await update($, names, () => storedNames)
    void refreshPeriods($)
    startAutoTimer($)
    return next(e)
  })

  on('session.attach', async ($, e, next) => {
    if (e.surface !== 'terminal') void $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS }).catch(() => {})
    return next(e)
  })

  on('command.run', { command: 'aco' }, async $ => {
    // focus: in the terminal the keys go straight to the panel (Tab moves, Enter presses, Esc leaves).
    await $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS, focus: true })
    await refresh($, false)
    return { text: "Apoc's Claude Optimizer opened." }
  })


  // Caveman, route 1: a system-prompt section. Where an organization's policy plugin sends
  // prompt events past personal plugins this hook never runs, and route 2 below takes over.
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    const level = await read($, caveman)
    const text = CAVE[level] ?? ''
    if (!text) return r
    if (!(await read($, composeOk))) await update($, composeOk, () => true)
    return { sections: [...r.sections, { id: `${P}:caveman`, text, scope: 'session' as const }] }
  })

  // Caveman, route 2: put the rule into the chat as a note the model reads (the user does not see it).
  // Sent when the level changes, after a compact, and every CAVE_EVERY turns; never twice in a row.
  on('turn.start', async ($, e, next) => {
    if (!e.agentId) isTurnRunning = true
    const r = await next(e)
    if (e.agentId) return r
    if ((await read($, shortenState)) === 'done') {
      undo = null
      await update($, shortenState, () => '')
    }
    try {
      if (await read($, composeOk)) return r
      const level = await read($, caveman)
      const sent = await read($, caveSent)
      const n = await read($, turns)
      // Re-sent only when needed: the level changed, a compact dropped it (caveSent is reset then),
      // replies drifted long, or as a backstop every CAVE_EVERY turns.
      const drift = CAVE_DRIFT[level] ?? 0
      const isDrifting =
        drift > 0 && n - sent.turn >= CAVE_DRIFT_GAP && replySizes.length >= 2 && replySizes.slice(-2).every(t => t > drift)
      const isDue = level !== sent.level || (level > 0 && (n - sent.turn >= (CAVE_EVERY[level] ?? 20) || isDrifting))
      if (!isDue || (level === 0 && sent.turn < 0)) return r
      const text = level ? caveNote(level) : caveOffNote
      const res = await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } } as any)
      if ((res as any)?.deny) return r
      await update($, caveSent, () => ({ level, turn: n }))
      caveInChat += tok(text)
      replySizes.length = 0
      await addSaved($, 'caveRule', tok(text))
    } catch {
      // Refused or unavailable: replies stay in their normal style.
    }
    return r
  })

  // Hide the tools of MCP servers switched off for this session from the model's tool list.
  on('tool.list', async ($, e, next) => {
    const listed = await next(e)
    if (listed.value === undefined) return listed
    const all = listed.value
    try {
      // Rough size of each tool's definition (name + description + schema), in tokens.
      const cost = (t: any) =>
        Math.round((t.name.length + (t.description?.length ?? 0) + JSON.stringify(t.inputSchema ?? t.input_schema ?? '').length) / 4)

      const info: McpInfo = {}
      for (const t of all) {
        const s = serverOf(t.name)
        if (!s) continue
        const cur = info[s] ?? { tokens: 0, tools: 0, sample: '', hint: '' }
        const short = t.name.split('__').slice(2).join('__')
        info[s] = {
          tokens: cur.tokens + cost(t),
          tools: cur.tools + 1,
          sample: cur.tools < 2 ? [cur.sample, short].filter(Boolean).join(', ') : cur.sample,
          hint:
            cur.tools < 8
              ? [cur.hint, `${short}${cur.tools === 0 ? ` (${String(t.description ?? '').slice(0, 200)})` : ''}`].filter(Boolean).join(', ')
              : cur.hint,
        }
      }
      const prev = await read($, mcpInfo)
      const merged = { ...prev, ...info }
      if (JSON.stringify(merged) !== JSON.stringify(prev)) await update($, mcpInfo, () => merged)

      const seen = Object.keys(info).sort()
      const known = await read($, servers)
      if (seen.some(s => !known.includes(s))) {
        await update($, servers, list => [...new Set([...list, ...seen])].sort())
      }
      const hidden = (await read($, off)).filter(s => !isAppServer(s))
      const keep = all.filter(t => {
        const s = serverOf(t.name)
        return !s || !hidden.includes(s)
      })
      const est = all.filter(t => !keep.includes(t)).reduce((n, t) => n + cost(t), 0)
      if (est !== (await read($, savings)).mcp) await update($, savings, s => ({ ...s, mcp: est }))
      return { value: keep }
    } catch {
      return listed
    }
  })


  // ---------- Read guards ----------
  // Large File Guard: a whole-file read of a big text file is refused once, with a note to read the
  // part that is needed. Asking again for the same file within 10 minutes goes through.
  // Repeat Read Guard: reading the same range of a file that has not changed since Claude read it
  // is refused once, with a note that it is already in context. Asking again goes through. An edit
  // to the file, or a compact, clears what was read.
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    const x = await read($, extras)
    const path: string = String((e as any).file_path ?? '')
    const offset = (e as any).offset
    const limit = (e as any).limit
    const key = `${path}|${offset ?? ''}|${limit ?? ''}`
    let st: { size: number; mtimeMs: number } | null = null
    try {
      const s = await $.fs.stat(path)
      if (s.kind === 'file') st = { size: s.size, mtimeMs: s.mtimeMs }
    } catch {
      st = null
    }
    const isText = !NOT_TEXT.test(path)

    // Ignore List: a generated or vendored file is refused once; asking again within 10 min reads it.
    const why = x.ignore ? ignoredBy(path, x.ignoreList) : undefined
    if (why && Date.now() - (ignoreAsked.get(path) ?? 0) > 10 * 60e3) {
      ignoreAsked.set(path, Date.now())
      if (st) await addSaved($, 'guard', Math.round(Math.min(st.size, 100_000) / 4))
      return {
        deny: `[Apoc's Optimizer] ${path} matches the ignore list (${why}): it is generated, vendored or noise, so reading it usually wastes context. Look at the source that produces it instead. If you really need it, call Read again the same way and it will go through.`,
      }
    }

    if (st && isText) {
      // Repeat read: same range, file unchanged since the last read.
      const seen = readLog.get(key)
      if (x.repeatRead && seen && seen.size === st.size && seen.mtimeMs === st.mtimeMs && !seen.isPassed) {
        seen.isPassed = true
        await addSaved($, 'guard', Math.round(st.size / 4))
        return {
          deny: `[Apoc's Optimizer] ${path} has not changed since you read it (turn ${seen.turn}), so it is already in your context. If you need it again because it was compacted away or you cannot see it, call Read again and it will go through.`,
        }
      }
      // Large file: whole-file read only.
      const tokens = Math.round(st.size / 4)
      const isWhole = offset === undefined && limit === undefined
      const lastAsk = bigAsked.get(path) ?? 0
      if (x.bigRead && isWhole && tokens > x.bigReadAt && Date.now() - lastAsk > 10 * 60e3) {
        bigAsked.set(path, Date.now())
        await addSaved($, 'guard', tokens - 200)
        return {
          deny: `[Apoc's Optimizer] ${path} is about ${k(tokens)} tokens. Read only the part you need with offset and limit (use Grep to find line numbers first). If you really need the whole file, call Read again the same way and it will go through.`,
        }
      }
    }

    const seenBefore = readLog.get(key)
    const r = await next(e)
    if (!st || r.deny !== undefined || r.isError) return r
    const res = r.result as any
    const content: string | undefined = res?.type === 'text' && typeof res.file?.content === 'string' ? res.file.content : undefined
    const turn = await read($, turns)
    readLog.set(key, { size: st.size, mtimeMs: st.mtimeMs, turn, isPassed: false })
    if (content === undefined || content.length > READ_TEXT_MAX) {
      readText.delete(key)
      return r
    }
    const old = readText.get(key)
    readText.set(key, content)
    // Diff on Re-read: the file changed since Claude read it (not by Claude's own edit, which clears
    // the log), so send only what changed. The next read of it goes through in full.
    if (x.diffRead && old !== undefined && seenBefore && (seenBefore.size !== st.size || seenBefore.mtimeMs !== st.mtimeMs)) {
      const d = diffText(old, content)
      if (d) {
        readLog.set(key, { size: st.size, mtimeMs: st.mtimeMs, turn, isPassed: true })
        const note = `[Apoc's Optimizer] ${path} changed since you read it (turn ${seenBefore.turn}). Only the change is shown below; the rest is as you read it then. If you no longer have that earlier read in view, call Read again and you will get the whole file.\n`
        const out = note + d
        await addSaved($, 'guard', Math.round((content.length - out.length) / 4))
        return { result: { ...res, file: { ...res.file, content: out, numLines: out.split('\n').length } } }
      }
    }
    return r
  })

  // ---------- Summaries of other long output ----------
  on('tool.call', { tool: 'Grep' }, async ($, e, next) => {
    const raw = await next(e)
    const x = await read($, extras)
    const r = searchIgnored(raw, x, `${(e as any).path ?? ''} ${(e as any).glob ?? ''}`)
    if (r !== raw) await addSaved($, 'guard', Math.max(0, Math.round((JSON.stringify(raw.result).length - JSON.stringify(r.result).length) / 4)))
    if (!x.sumSearch || r.deny !== undefined || r.isError) return r
    const res = r.result as any
    if (typeof res?.content !== 'string' || res.content.length < SQUEEZE_AT) return r
    try {
      const out = await summarize($, 'search results', `pattern ${String((e as any).pattern ?? '')}`, res.content,
        'Keep every file path with its line numbers for the matches that matter, and say how many matches there were in total.')
      if (!out) return r
      return { result: { ...res, content: out, numLines: out.split('\n').length } }
    } catch {
      return r
    }
  })

  on('tool.call', { tool: 'Glob' }, async ($, e, next) => {
    const raw = await next(e)
    const r = searchIgnored(raw, await read($, extras), `${(e as any).path ?? ''} ${(e as any).pattern ?? ''}`)
    if (r !== raw) await addSaved($, 'guard', Math.max(0, Math.round((JSON.stringify(raw.result).length - JSON.stringify(r.result).length) / 4)))
    return r
  })

  on('tool.call', { tool: 'WebFetch' }, async ($, e, next) => {
    const r = await next(e)
    if (!(await read($, extras)).sumWeb || r.deny !== undefined || r.isError) return r
    const res = r.result as any
    if (typeof res?.result !== 'string' || res.result.length < SQUEEZE_AT) return r
    try {
      const out = await summarize($, 'web page', String((e as any).url ?? ''), res.result,
        'Keep code, commands, version numbers, names and anything the question asked about, verbatim.')
      if (!out) return r
      return { result: { ...res, result: out } }
    } catch {
      return r
    }
  })

  // Every other tool call: an edit or write clears what was read from that file, so the next read
  // always goes through; a long connector result is summarized when that setting is on.
  on('tool.call', async ($, e, next) => {
    // Loop Detector: the same call failing again and again. After LOOP_AT failures in a row the
    // next identical call is refused once, with a note to step back; asking again goes through.
    const { consent: _c, agentId: _a, requestMeta: _m, tool_use_id: _t, toolUseId: _u, ...callInput } = e as any
    const loopKey = JSON.stringify(callInput)
    if ((fails.get(loopKey) ?? 0) >= LOOP_AT && !loopFlagged.has(loopKey) && (await read($, extras)).loop) {
      loopFlagged.add(loopKey)
      return {
        deny: `[Apoc's Optimizer] This exact ${e.tool} call has failed ${fails.get(loopKey)} times in a row. Repeating it is unlikely to work. Stop and work out why (read the error, check your assumptions), try a different approach, or ask the user. If you are sure it should be retried as is, call it again and it will go through.`,
      }
    }
    const r = await next(e)
    // Skill use, kept across sessions, so the audit can tell which skills earn their place.
    if (e.tool === 'Skill' && r.deny === undefined && !r.isError) {
      const name = String((e as any).skill ?? '')
      if (name) {
        const used = ((await $.store.get('skillUse')) as Record<string, number> | undefined) ?? {}
        used[name] = Date.now()
        await $.store.set('skillUse', used)
      }
    }
    if (r.deny === undefined) {
      if (r.isError) fails.set(loopKey, (fails.get(loopKey) ?? 0) + 1)
      else if (fails.has(loopKey)) {
        fails.delete(loopKey)
        loopFlagged.delete(loopKey)
      }
    }
    if (EDIT_TOOLS.includes(e.tool)) {
      const path = String((e as any).file_path ?? (e as any).notebook_path ?? '')
      for (const key of [...readLog.keys()]) if (key.startsWith(`${path}|`)) readLog.delete(key)
      for (const key of [...readText.keys()]) if (key.startsWith(`${path}|`)) readText.delete(key)
      return r
    }
    if (!e.tool.startsWith('mcp__') || r.deny !== undefined || r.isError) return r
    const s = serverOf(e.tool)
    if (!s || isAppServer(s) || !(await read($, extras)).sumMcp) return r
    const text = r.text ?? ''
    if (text.length < SQUEEZE_AT) return r
    try {
      const out = await summarize($, 'connector result', e.tool, text,
        'Keep every id, link, name, number and date verbatim; those are what the next step uses.')
      if (!out) return r
      const res = r.result as any
      if (typeof res === 'string') return { result: out as any }
      if (Array.isArray(res)) return { result: [{ type: 'text', text: out }] as any }
      return r
    } catch {
      return r
    }
  })

  // Squeeze: long Bash output is summarised by Haiku before it enters context.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const first = await next(e)
    const x = await read($, extras)
    const isFull = String(e.command ?? '').includes(FULL_MARK)
    let r = first
    // Clean Terminal Output: rule-based, no model. Output under CLEAN_AT characters is left alone,
    // and error and warning lines are never cut.
    const res0 = first.result as any
    const size0 = (typeof res0?.stdout === 'string' ? res0.stdout.length : 0) + (typeof res0?.stderr === 'string' ? res0.stderr.length : 0)
    if (x.clean && !isFull && first.deny === undefined && res0 && size0 >= CLEAN_AT) {
      const res = res0
      const out = typeof res.stdout === 'string' ? cleanOutput(res.stdout, x.cleanRules) : { text: res.stdout, rules: [] }
      const err = typeof res.stderr === 'string' ? cleanOutput(res.stderr, x.cleanRules) : { text: res.stderr, rules: [] }
      const before = (res.stdout?.length ?? 0) + (res.stderr?.length ?? 0)
      const after = (out.text?.length ?? 0) + (err.text?.length ?? 0)
      if (before - after > 400 && after < before * 0.9) {
        const rules = [...new Set([...out.rules, ...err.rules])]
        const note = `\n[Apoc's Optimizer: cleaned ${k(before / 4)} → ${k(after / 4)} tokens (removed ${rules.join(', ')}). Errors and warnings are kept. For everything, re-run with "${FULL_MARK}" at the end of the command.]`
        const stdout = `${out.text}${note}`
        await addSaved($, 'clean', Math.round((before - after - note.length) / 4))
        r = { ...first, result: { ...res, stdout, stderr: err.text }, text: `${stdout}\n${err.text ?? ''}` }
      }
    }
    const keep = r === first ? first : { result: r.result }
    if (isFull || !(await read($, squeeze)) || r.deny !== undefined || !r.text || r.text.length < SQUEEZE_AT) return keep
    try {
      const tail = r.text.split('\n').slice(-15).join('\n')
      const helper = await read($, squeezeModel)
      const m = await $.model.complete({
        model: helper,
        prompt:
          `Summarise this terminal output for a coding agent in at most 15 lines. Keep every error, failing test name, file:line, exit status and final result verbatim. Drop progress bars and repeated lines.\n\nCommand: ${e.command}\n\n${r.text.slice(0, 60000)}`,
      })
      await addSaved($, 'haiku', usageTokens(m.usage))
      if (!m.isAnswered) return keep
      const out = `[Apoc's Optimizer: ${k(r.text.length / 4)} tokens of output summarized by ${modelName(helper)}; re-run with a filter, or add "${FULL_MARK}" to the command, for detail]\n${m.text}\n--- last lines ---\n${tail}`
      await addSaved($, 'squeeze', Math.round((r.text.length - out.length) / 4))
      return { result: { ...(r.result as any), stdout: out, stderr: '' } }
    } catch {
      return keep
    }
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) {
      isTurnRunning = false
      await update($, turns, n => n + 1)
      if (e.usage?.model && e.usage.model !== (await read($, model))) await update($, model, () => e.usage!.model)
      if (e.usage) {
        const u = e.usage as any
        await update($, cache, () => ({ read: u.cache_read_input_tokens ?? 0, write: u.cache_creation_input_tokens ?? 0, fresh: u.input_tokens ?? 0 }))
      }
      // Live savings: hidden MCP tools stayed out of this turn's request(s) (counted once),
      // and the caveman level's estimated cut on this reply's visible text.
      const sv = await read($, savings)
      if (sv.mcp > 0) await addSaved($, 'mcpTotal', sv.mcp)
      // Any connector still under a bare id gets a name, once.
      await nameServers($)
      const level = await read($, caveman)
      const cut = CAVE_CUT[level] ?? 0
      if (cut > 0 && e.answer) await addSaved($, 'caveman', Math.round((tok(e.answer) * cut) / (1 - cut)))
      if (e.answer) {
        replySizes.push(tok(e.answer))
        if (replySizes.length > 4) replySizes.shift()
      }
      // Rule notes still in the chat are re-read from cache each turn, at about a tenth of the price.
      if (caveInChat > 0) await addSaved($, 'caveRule', Math.round(caveInChat * 0.1))
    }
    const s = await refresh($, !e.agentId)
    if (e.agentId) return r
    // A compact sent as a /compact prompt has finished once the context has dropped.
    if (pendingCompactBefore !== null && s.tokens < pendingCompactBefore * 0.9) {
      const before = pendingCompactBefore
      pendingCompactBefore = null
      await afterCompact($, before)
      return r
    }
    const thr = await read($, threshold)
    const lastAt = ((await $.store.get('lastCompactTry')) as number | undefined) ?? 0
    // Guard: a wait between automatic compacts, so a low threshold can't loop.
    const waitMin = await read($, cooldown)
    if (thr > 0 && s.percent >= thr && Date.now() - lastAt > waitMin * 60e3) {
      wantCompact = true
      $.ui.toast(`Context at ${s.percent}%: auto-compacting (set to ${thr}%)`)
      return r
    }
    const was = await read($, alerted)
    const lvl = s.percent >= 85 ? 85 : s.percent >= 70 ? 70 : 0
    if (lvl > was) {
      $.ui.toast(`Context at ${s.percent}%. Consider compacting (/aco).`)
      await update($, alerted, () => lvl)
    }
    return r
  })

  // The band above the prompt: a tray of icon chips. One-press actions run on tap; chips with
  // choices open a small menu card above the tray (tap the chip again, or pick, to close it).
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const s = await read($, snap)
    const cave = await read($, caveman)
    const sv = await read($, savings)
    const open = await read($, menu)
    const shortening = await read($, shortenState)
    const last = await read($, lastTurn)
    const pct = s?.percent ?? 0
    const isTerminal = e.surface === 'terminal'

    const toggleMenu = (id: string) => void update($, menu, m => (m === id ? '' : id))
    const pick = (fn: () => Promise<void> | void) => () => {
      void update($, menu, () => '')
      void fn()
    }

    // A small coloured square with a glyph, like an app icon.
    const Badge = (p: { bg: string; glyph: string }) =>
      isTerminal ? <Text color={p.bg}>{p.glyph}</Text> : <Text backgroundColor={p.bg} color="#ffffff">{` ${p.glyph} `}</Text>
    // Narrow band: icons only, so the row never wraps.
    // bodyColumns is terminal cells; desktop reports a small figure there, so only the terminal shrinks.
    const isNarrow = isTerminal && (e.props.bodyColumns ?? 200) < 110

    // A value after a chip's name, as coloured text (no filled block).
    // A chip reads "Name: Value", the value at full size in its own colour.
    const Pill = (p: { children: any; bg?: string }) => (
      <Text color={p.bg ?? '#b0b0b0'} weight="medium" tabular>{` ${p.children}`}</Text>
    )

    const Chip = (p: { id: string; bg: string; glyph: string; name: string; pill?: string; pillBg?: string; onPress: () => void; isOn?: boolean }) => (
      <Box flexDirection="row" alignItems="center" flexShrink={0}>
        <Button key={`band-${p.id}`} plain dimColor={!p.isOn} onPress={p.onPress}>
          <Badge bg={p.bg} glyph={p.glyph} />
          {isNarrow ? '' : <Text>{` ${p.name}${p.pill ? ':' : ''}`}</Text>}
          {p.pill ? <Pill bg={p.pillBg}>{p.pill}</Pill> : ''}
        </Button>
      </Box>
    )

    // Menu card rows. A choice shows a dot when current and a ring otherwise; an action shows an arrow.
    const Row = (p: { id: string; isOn: boolean; isAction?: boolean; dot?: string; title: string; hint?: string; onPress: () => void }) => (
      <Box flexDirection="row" alignItems="center" columnGap={1}>
        <Text color={p.isAction ? '#2f9e6e' : p.isOn ? (p.dot ?? '#e8a33d') : undefined} dimColor={!p.isAction && !p.isOn}>
          {p.isAction ? '→' : p.isOn ? '●' : '○'}
        </Text>
        <Button key={`menu-${p.id}`} plain dimColor={!p.isAction && !p.isOn} onPress={p.onPress}>
          <Text weight={p.isOn || p.isAction ? 'medium' : 'regular'}>{p.title}</Text>
        </Button>
        {p.hint ? (
          <Text dimColor size="caption">
            {p.hint}
          </Text>
        ) : (
          ''
        )}
      </Box>
    )

    // The pop-up for a chip with choices: centred over the row.
    const Card = (p: { title: string; children: any }) => (
      <Box
        key="band-card"
        flexDirection="column"
        borderStyle="round"
        borderColor="#3a3a3a"
        backgroundColor={isTerminal ? undefined : '#1e1e1e'}
        paddingX={2}
        paddingY={1}
        rowGap={1}
        alignSelf="center"
      >
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={2}>
          <Text weight="semibold">{p.title}</Text>
          <Button key="band-card-close" plain dimColor role="dismiss" onPress={() => void update($, menu, () => '')}>
            ✕ Cancel
          </Button>
        </Box>
        {p.children}
      </Box>
    )

    const card =
      open === 'compact' ? (
        <Card title="Compact the chat now">
          <Box flexDirection="row" columnGap={1} alignItems="center">
            <Button key="menu-compact-plan" variant="primary" onPress={pick(() => compact($, true))}>
              Compact, Keep Plan
            </Button>
            <Button key="menu-compact-all" variant="secondary" onPress={pick(() => compact($, false))}>
              Compact Everything
            </Button>
          </Box>
          <Text dimColor size="caption">
            Keep plan leaves tasks and decisions in full. Everything gives the smallest summary.
          </Text>
        </Card>
      ) : null

    // One open row, no frame. Left: quiet status. Right: the things you press, the main action last.
    return (
      <Box flexDirection="column" gap={0}>
        {card}
        <Box flexDirection="row" flexWrap="nowrap" alignItems="center" paddingX={1} columnGap={2}>
          {/* Status: small and dim */}
          <Box flexDirection="row" alignItems="center" flexShrink={0}>
            <Text color={levelColor(pct)} size="caption">
              ●{' '}
            </Text>
            <Text dimColor size="caption" tabular>
              {s ? `${k(s.tokens)} / ${k(s.window)}${isNarrow ? '' : ` · ${pct}%`}` : '…'}
            </Text>
          </Box>
          <Box flexDirection="row" alignItems="center" flexShrink={0}>
            <Text dimColor size="caption" tabular>
              {last === null
                ? `${isNarrow ? '' : 'last turn used '}–`
                : `${isNarrow ? '' : last >= 0 ? 'last turn used ' : 'last turn freed '}${k(Math.abs(last))}`}
            </Text>
          </Box>
          <Box flexGrow={1} flexShrink={1} />
          {/* Settings you change, then actions */}
          <Chip
            id="cave"
            bg="#7c5cff"
            glyph="🦴"
            name="Caveman"
            pill={CAVE_NAMES[cave]}
            pillBg={cave ? ['#b0b0b0', '#6aa5f7', '#e8a33d', '#f0736a'][cave] : undefined}
            isOn={cave > 0}
            onPress={() => void setCaveman($, (cave + 1) % CAVE_NAMES.length)}
          />
          <Chip id="compact" bg="#2f9e6e" glyph="⇲" name="Compact" isOn={open === 'compact'} onPress={() => toggleMenu('compact')} />
          {shortening === 'busy' ? (
            <Chip id="tighten-cancel" bg="#c0392b" glyph="✕" name="Cancel shortening" isOn onPress={() => cancelShorten($)} />
          ) : shortening === 'done' ? (
            <Chip id="tighten-undo" bg="#5b6470" glyph={isTerminal ? '↶' : '↩'} name="Undo shorten" isOn onPress={() => void undoShorten($)} />
          ) : (
            // ✂ and ⚙ (and ↩) have emoji presentation: many terminals draw them two cells wide while
            // the layout counts one, which eats the next space and shifts every click target after
            // it. The terminal gets text-presentation look-alikes that are one cell everywhere.
            <Chip id="tighten" bg="#d9822b" glyph={isTerminal ? '✄' : '✂'} name="Shorten Prompt" isOn onPress={() => void tighten($)} />
          )}
          {isTerminal ? (
            <Chip id="pane" bg="#9aa0a6" glyph="≡" name="Settings" isOn onPress={() => void $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS, focus: true })} />
          ) : (
            <Box flexShrink={0}>
              <Button key="band-pane" plain dimColor onPress={() => void $.ui.open({ id: PANE, title: PANE_TITLE, columns: PANE_COLUMNS, focus: true })}>
                <Text size="heading">⚙</Text>
              </Button>
            </Box>
          )}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Select, Input } = $.ui.resolve(e)
    const s = await read($, snap)
    const au = await read($, audit)
    const pr = await read($, procs)
    const procMb = pr ? pr.list.reduce((n, p) => n + p.mb, 0) : 0
    // Context audit: skills grouped by where they come from, how recently each group was used, and
    // the ones worth fixing.
    const used = ((await $.store.get('skillUse')) as Record<string, number> | undefined) ?? {}
    const since = ((await $.store.get('skillTrackSince')) as number | undefined) ?? Date.now()
    const trackDays = Math.floor((Date.now() - since) / 864e5)
    const SOURCE_NAMES: Record<string, string> = { userSettings: 'Your skills', projectSettings: 'Project skills', 'built-in': 'Built in', policySettings: 'Organization' }
    type SkillRow = { name: string; tokens: number; lastUsed: number; isEditable: boolean; isWordy: boolean; isUnused: boolean }
    const ownerMap = new Map<string, { id: string; label: string; isPlugin: boolean; tokens: number; lastUsed: number; rows: SkillRow[] }>()
    for (const sk of au?.skills ?? []) {
      const id = sk.plugin ?? sk.source
      const o = ownerMap.get(id) ?? { id, label: sk.plugin ?? SOURCE_NAMES[sk.source] ?? sk.source, isPlugin: !!sk.plugin, tokens: 0, lastUsed: 0, rows: [] }
      const lastUsed = Math.max(used[sk.name] ?? 0, sk.plugin ? (used[`${sk.plugin}:${sk.name}`] ?? 0) : 0)
      const isEditable = sk.source === 'userSettings' || sk.source === 'projectSettings'
      o.rows.push({
        name: sk.name,
        tokens: sk.tokens,
        lastUsed,
        isEditable,
        // Long descriptions on skills you can edit (your own and the project's).
        isWordy: isEditable && sk.tokens >= 150,
        isUnused: !lastUsed && trackDays >= 14 && sk.source !== 'built-in',
      })
      o.tokens += sk.tokens
      o.lastUsed = Math.max(o.lastUsed, lastUsed)
      ownerMap.set(id, o)
    }
    const owners = [...ownerMap.values()]
      .map(o => ({ ...o, rows: o.rows.sort((a, b) => b.tokens - a.tokens), isUnused: !o.lastUsed && trackDays >= 14 && o.tokens >= 200 && o.label !== 'Built in' }))
      .sort((a, b) => b.tokens - a.tokens)
    const skillTotal = owners.reduce((n, o) => n + o.tokens, 0)
    const skillCount = owners.reduce((n, o) => n + o.rows.length, 0)
    const ownerFixes = (o: (typeof owners)[number]) => o.rows.filter(r => r.isWordy).length + (o.isUnused ? 1 : 0)
    const skillFixes = owners.reduce((n, o) => n + ownerFixes(o), 0)
    const instrFixes = (au?.items ?? []).filter(i => i.kind === 'Instructions file' && i.tokens >= 3000).length
    const fixes = skillFixes + instrFixes
    const everyTotal = (au?.items ?? []).reduce((n, i) => n + i.tokens, 0) + caveInChat

    const list = await read($, servers)
    const info = await read($, mcpInfo)
    const hidden = await read($, off)
    const thr = await read($, threshold)
    const cave = await read($, caveman)
    const sq = await read($, squeeze)
    const sv = await read($, savings)
    const def = await read($, defaults)
    const per = await read($, periods)
    const isFillerOn = await read($, filler)
    const isRewriteOn = await read($, rewrite)
    const shortenWith = await read($, shortenModel)
    const squeezeWith = await read($, squeezeModel)
    const waitMin = await read($, cooldown)
    const x = await read($, extras)
    const ca = await read($, cache)
    const setX = (patch: Partial<Extras>) => void update($, extras, v => ({ ...v, ...patch }))
    const cacheTotal = ca ? ca.read + ca.write + ca.fresh : 0
    const cachePct = cacheTotal ? Math.round((ca!.read / cacheTotal) * 100) : 0
    const nowCfg: Defaults = {
      caveman: cave,
      squeeze: sq,
      threshold: thr,
      off: [...hidden].sort(),
      filler: isFillerOn,
      rewrite: isRewriteOn,
      shortenModel: shortenWith,
      squeezeModel: squeezeWith,
      cooldown: waitMin,
      extras: x,
    }
    const isDefault = same(def, nowCfg)
    // Presets: named sets of settings, kept across sessions.
    const presetMap = ((await $.store.get('presets')) as Record<string, Defaults> | undefined) ?? {}
    const presetNames = Object.keys(presetMap).sort((a, b) => a.localeCompare(b))
    const active = await read($, activePreset)
    const activeCfg = active ? presetMap[active] : undefined
    const isPresetChanged = !!activeCfg && !same({ ...BASE, ...activeCfg, off: [...(activeCfg.off ?? [])].sort() }, nowCfg)
    const isNaming = await read($, presetEdit)
    const PRESET_OPTS = [{ v: '', label: presetNames.length ? 'Choose preset…' : 'No presets yet' }, ...presetNames.map(n => ({ v: n, label: n }))]

    const lastAt = ((await $.store.get('lastCompactAt')) as number | undefined) ?? 0
    const lastLabel = lastAt
      ? new Date(lastAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'never'
    const found = await read($, names)

    const pct = s?.percent ?? 0
    const color = levelColor(pct)
    const total = savedTotal(sv)
    const net = total - sv.haiku

    // MCP: user-facing servers as chips, the app's own grouped into one.
    const tokOf = (n: string) => info[n]?.tokens ?? 0
    const userServers = list.filter(n => !isAppServer(n)).sort((a, b) => tokOf(b) - tokOf(a))
    const appServers = list.filter(isAppServer)
    const builtIn = userServers.filter(n => n in LABELS)
    const extra = userServers.filter(n => !(n in LABELS))
    const isMcpOpen = await read($, mcpOpen)
    const isDetailsOpen = await read($, detailsOpen)
    const appTokens = appServers.reduce((n, x) => n + tokOf(x), 0)
    const activeTokens = list.filter(n => isAppServer(n) || !hidden.includes(n)).reduce((n, x) => n + tokOf(x), 0)
    const hiddenCount = userServers.filter(n => hidden.includes(n)).length
    const toggle = (names: string[], hide: boolean) =>
      void setOff($, hide ? [...new Set([...hidden, ...names])] : hidden.filter(x => !names.includes(x)))

    // Layout: a settings list. Every card has the same fixed width, so the panel reads as one narrow
    // column however wide the pane is. In a row the label is at the left edge and its control at the
    // right edge; in a card's heading the title is left and its actions right.
    const isTerminal = e.surface === 'terminal'
    const LINE = '#2e2e2e'
    // Desktop: one fixed-width column. Terminal: fit the pane (a 58-cell card in a 52-cell pane clips).
    const W = isTerminal ? Math.max(30, Math.min(58, (e.props.bodyColumns ?? 58) - 1)) : 58 // cells
    // Only a very narrow terminal stacks a row's controls under its name.
    const isStacked = isTerminal && W < 40
    const openGroups = await read($, mcpGroups)
    const isGroupOpen = (id: string) => openGroups.includes(id)
    const foldGroup = (id: string) => void update($, mcpGroups, g => (g.includes(id) ? g.filter(x => x !== id) : [...g, id]))

    const Heading = (p: { children: any }) => (
      <Text size="footnote" weight="semibold" dimColor>
        {p.children}
      </Text>
    )
    // Terminal: explanations longer than a short status are left out; every line counts there.
    const hintText = (c: any) => (Array.isArray(c) ? c.join('') : typeof c === 'string' ? c : '')
    const Hint = (p: { children: any }) =>
      isTerminal && hintText(p.children).length > 44 ? (
        ''
      ) : (
        <Text size="caption" dimColor>
          {p.children}
        </Text>
      )
    // A text link: dim at rest, underlined under the pointer.
    // Terminal: bracketed like every other button there, so it reads as pressable.
    const LinkButton = (p: { id: string; children: any; onPress: () => void }) => (
      <Box key={`link-${p.id}`}>
        <Button key={p.id} {...(isTerminal ? {} : { plain: true as const })} dimColor hover={{ underline: true, dimColor: false }} onPress={p.onPress}>
          {p.children}
        </Button>
      </Box>
    )
    const Card = (p: { title: any; actions?: any; children?: any }) => (
      <Box
        flexDirection="column"
        width={W}
        borderStyle="round"
        borderColor={LINE}
        paddingX={isTerminal ? 1 : 'sm'}
        paddingY={isTerminal ? 0 : 'sm'}
        rowGap={isTerminal ? 0 : 'xs'}
      >
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap={2} paddingX={isTerminal ? 0 : 'sm'}>
          {p.title}
          <Box flexDirection="row" alignItems="center" columnGap="md">
            {p.actions ?? ''}
          </Box>
        </Box>
        {p.children ?? ''}
      </Box>
    )
    // One setting: name and hint at the left, control(s) at the right edge.
    // Terminal: no row shading (a dark fill reads as a smear on light themes and most palettes).
    const BAR = isTerminal ? undefined : '#232323'
    const Row = (p: { name: string; hint?: string; children?: any }) =>
      isStacked ? (
        <Box flexDirection="column" paddingX="sm">
          <Text weight="medium">{p.name}</Text>
          <Box flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="sm">
            {p.children ?? ''}
          </Box>
        </Box>
      ) : (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md" backgroundColor={BAR} paddingX={isTerminal ? 0 : 'sm'} paddingY={isTerminal ? 0 : 'xs'}>
        <Box flexDirection="column" flexShrink={1}>
          <Text weight={isTerminal ? 'regular' : 'medium'} wrap={isTerminal ? 'truncate-end' : undefined}>{p.name}</Text>
          {p.hint && !isTerminal ? <Hint>{p.hint}</Hint> : ''}
        </Box>
        <Box flexDirection="row" alignItems="center" columnGap="sm" flexShrink={0}>
          {p.children ?? ''}
        </Box>
      </Box>
    )
    // Terminal: the Select's drop-down list traps the keys inside a pane (and two in a row overlap),
    // so there each pick is a button that steps to the next choice: [ wait 5 min › ].
    const Pick = (p: { id: string; value: string; options: { v: string; label: string }[]; onPick: (v: string) => void }) => {
      if (!isTerminal)
        return <Select key={`${p.id}-select`} value={p.value} options={p.options.map(o => ({ value: o.v, label: o.label }))} onSelect={v => p.onPick(v)} />
      const real = p.options.filter(o => o.v !== '')
      const cur = p.options.find(o => o.v === p.value)
      if (!real.length)
        return (
          <Text size="caption" dimColor>
            {cur?.label ?? ''}
          </Text>
        )
      const i = real.findIndex(o => o.v === p.value)
      const nextOpt = real[(i + 1) % real.length]!
      return (
        <Button key={`${p.id}-select`} variant="secondary" onPress={() => p.onPick(nextOpt.v)}>
          {`${cur?.label ?? real[0]!.label} ›`}
        </Button>
      )
    }
    // An on/off switch: a power mark and the word, green when on and red when off.
    // Terminal: a bracketed button, "[ ● on ]" in green or "[ ○ off ]" dim.
    const Power = (p: { id: string; isOn: boolean; onPress: () => void }) =>
      isTerminal ? (
        <Button key={`${p.id}-power`} variant="secondary" onPress={p.onPress}>
          <Text color={p.isOn ? 'success' : undefined} dimColor={!p.isOn}>
            {p.isOn ? '● on ' : '○ off'}
          </Text>
        </Button>
      ) : (
        <Button key={`${p.id}-power`} variant="secondary" onPress={p.onPress}>
          <Text color={p.isOn ? 'success' : 'error'}>{p.isOn ? '⏻ On' : '⏻ Off'}</Text>
        </Button>
      )
    // A settings group: folded by default. Header: fold toggle and title at the left; how many are on
    // (and, for a group with a master switch, that switch) at the right.
    const SetGroup = (p: { id: string; title: string; status: string; control?: any; children?: any }) => (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md" backgroundColor={BAR} paddingX={isTerminal ? 0 : 'sm'} paddingY={isTerminal ? 0 : 'xs'}>
          <Button key={`fold-${p.id}`} plain onPress={() => foldGroup(p.id)}>
            <Text weight="medium">{`${isGroupOpen(p.id) ? '▾' : '▸'} ${p.title}`}</Text>
          </Button>
          <Box flexDirection="row" alignItems="center" columnGap="sm" flexShrink={0}>
            <Text size="caption" dimColor tabular>
              {p.status}
            </Text>
            {p.control ?? ''}
          </Box>
        </Box>
        {isGroupOpen(p.id) && (
          <Box flexDirection="column" rowGap={isTerminal ? 0 : 'xs'} marginTop={isTerminal ? 0 : 1} paddingLeft={isTerminal ? 2 : 'md'}>
            {p.children ?? ''}
          </Box>
        )}
      </Box>
    )
    // A share bar: no surface has a Progress element any more. Fixed-width columns (label, track,
    // value) so every bar starts and ends at the same place; the track is two filled Boxes, which
    // line up on desktop's proportional font where block characters do not.
    const Meter = (p: { label: string; value: number; max: number; valueText: string }) => {
      const cells = Math.max(6, Math.min(16, W - 34))
      const fill = Math.min(cells, Math.max(p.value > 0 ? 1 : 0, Math.round((p.value / p.max) * cells)))
      return (
        <Box flexDirection="row" alignItems="center" columnGap="sm">
          <Box flexGrow={1} flexShrink={1}>
            <Text wrap="truncate-end">{p.label}</Text>
          </Box>
          <Box flexDirection="row" width={cells} height={1} flexShrink={0}>
            {fill > 0 ? <Box width={fill} height={1} backgroundColor="#6aa5f7" /> : ''}
            {cells - fill > 0 ? <Box width={cells - fill} height={1} backgroundColor="#333333" /> : ''}
          </Box>
          <Box width={6} flexShrink={0} justifyContent="flex-end">
            <Text size="caption" dimColor tabular>
              {p.valueText}
            </Text>
          </Box>
        </Box>
      )
    }
    const onCount = (flags: boolean[]) => `${flags.filter(Boolean).length} of ${flags.length} on`
    // Keeps a stored model that is no longer in the list selectable, so the picker never shows blank.
    const withCurrent = (opts: { v: string; label: string }[], v: string) => (opts.some(o => o.v === v) ? opts : [...opts, { v, label: v }])
    const setRule = (id: keyof CleanRules) => {
      if (!x.clean) {
        setX({ clean: true, cleanRules: { ...x.cleanRules, [id]: true } })
        return
      }
      setX({ cleanRules: { ...x.cleanRules, [id]: !x.cleanRules[id] } })
    }
    const BIG_AT = [5000, 10000, 15000, 30000].map(v => ({ v: String(v), label: `over ${k(v)}` }))
    const WAITS = [2, 5, 10, 15, 30].map(v => ({ v: String(v), label: `wait ${v} min` }))
    const LEVELS = CAVE_NAMES.map((name, i) => ({ v: String(i), label: name }))
    const AUTO_AT = [0, 20, 30, 40, 50, 60, 70, 80, 90].map(v => ({ v: String(v), label: v ? `At ${v}%` : 'Off' }))

    // MCP: one line per server. Power mark and name at the left, its tokens at the right edge.
    const McpRow = (p: { name: string }) => {
      const isOff = hidden.includes(p.name)
      return (
        <Box flexDirection="row" justifyContent="space-between" alignItems="center">
          <Button key={`mcp-${p.name}`} plain onPress={() => toggle([p.name], !isOff)}>
            <Text color={isOff ? 'error' : 'success'}>⏻</Text>
            <Text dimColor={isOff} strikethrough={isOff}>{`  ${label(p.name, info[p.name]?.sample, found)}`}</Text>
          </Button>
          <Text size="caption" dimColor tabular>
            {tokOf(p.name) ? `~${k(tokOf(p.name))}` : ''}
          </Text>
        </Box>
      )
    }
    // A group: the fold toggle and its total at the left, the group's actions at the right.
    const Group = (p: { id: string; title: string; count: number; tokens: number; actions?: any; children?: any }) => (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" alignItems="center" backgroundColor={BAR} paddingX="sm" paddingY="xs">
          <Button key={`mcp-fold-${p.id}`} plain onPress={() => foldGroup(p.id)}>
            <Text size="footnote" weight="semibold" dimColor>
              {`${isGroupOpen(p.id) ? '▾' : '▸'} ${p.title} (${p.count})`}
            </Text>
          </Button>
          <Box flexDirection="row" alignItems="center" columnGap="md">
            {isGroupOpen(p.id) ? (p.actions ?? '') : ''}
            <Text size="caption" dimColor tabular>
              ~{k(p.tokens)}
            </Text>
          </Box>
        </Box>
        {isGroupOpen(p.id) && (
          <Box flexDirection="column" marginTop={isTerminal ? 0 : 1} paddingX={isTerminal ? 1 : 'sm'} rowGap={isTerminal ? 0 : 'xs'}>
            {p.children ?? ''}
          </Box>
        )}
      </Box>
    )
    const groupActions = (id: string, names: string[], hasFindNames = false) => (
      <Box flexDirection="row" alignItems="center" columnGap="md">
        {hasFindNames ? (
          <LinkButton id="mcp-names" onPress={() => void nameServers($, true)}>
            Find Names
          </LinkButton>
        ) : (
          ''
        )}
        <LinkButton id={`mcp-${id}-hide`} onPress={() => toggle(names, true)}>
          All Off
        </LinkButton>
        <LinkButton id={`mcp-${id}-show`} onPress={() => toggle(names, false)}>
          All On
        </LinkButton>
      </Box>
    )

    const caveNet = (sv.caveman ?? 0) - (sv.caveRule ?? 0)
    const parts = [
      sv.mcpTotal > 0 ? `MCP servers turned off ${k(sv.mcpTotal)}` : '',
      sv.squeeze > 0 ? `summaries ${k(sv.squeeze)}` : '',
      (sv.guard ?? 0) > 0 ? `read guards ~${k(sv.guard)}` : '',
      (sv.clean ?? 0) > 0 ? `terminal cleanup ${k(sv.clean ?? 0)}` : '',
      sv.tighten > 0 ? `shortened prompts ${k(sv.tighten)}` : '',
      sv.compact > 0 ? `compacts ${k(sv.compact)}` : '',
    ].filter(Boolean)

    return (
      <Box flexDirection="column" rowGap={isTerminal ? 1 : 'sm'} padding={isTerminal ? 0 : 'sm'}>
        {isTerminal ? (
          <Box paddingX="sm">
            <Hint>{e.props.isFocused ? 'Tab move · Enter press · Esc back' : 'ctrl+x tab to use · ctrl+x x to close'}</Hint>
          </Box>
        ) : (
          ''
        )}
        <Card
          title={
            <Box flexDirection="row" alignItems="center" columnGap="sm">
              <Text color={color}>●</Text>
              <Text weight="semibold" tabular>
                {s ? `${pct}% context used` : 'Reading…'}
              </Text>
            </Box>
          }
          actions={<Hint>{s ? `${k(s.tokens)} / ${k(s.window)} · $${s.usd.toFixed(2)}` : ''}</Hint>}
        >
          <Box flexDirection="row" alignItems="center" columnGap="sm" paddingX="sm">
            <Text size="caption" color={!ca ? undefined : cachePct >= 80 ? 'success' : cachePct >= 50 ? 'warning' : 'error'} dimColor={!ca}>
              {ca ? `Cache ${cachePct}%` : 'Cache …'}
            </Text>
            <Hint>
              {ca
                ? ca.write > ca.read
                  ? `last turn re-cached ~${k(ca.write)} tokens at full price`
                  : `of last turn read from cache, at ~1/10 the price`
                : 'shown after the next turn'}
            </Hint>
          </Box>
          <Box flexDirection="row" alignItems="center" columnGap="sm" paddingX="sm">
            <Box flexDirection="row" alignItems="center" columnGap="sm" flexShrink={0}>
              <Button key="compact-plan" variant="primary" onPress={() => void compact($, true)}>
                Compact, Keep Plan
              </Button>
              <Button key="compact" onPress={() => void compact($, false)}>
                Compact Everything
              </Button>
            </Box>
          </Box>
          <Box paddingX="sm">
            <Hint>Last compacted: {lastLabel}</Hint>
          </Box>
        </Card>

        <Card
          title={
            <Box flexDirection="row" alignItems="center" columnGap="sm">
              <Heading>SETTINGS</Heading>
              {active && !isPresetChanged ? (
                <Text size="caption" color="#6aa5f7">{isTerminal ? active : `Using Preset: ${active}`}</Text>
              ) : isDefault ? (
                <Text size="caption" dimColor>
                  {isTerminal ? 'default' : 'Using Default'}
                </Text>
              ) : (
                <Text size="caption" color="warning">
                  {isTerminal ? '● unsaved' : '● Using Modified (unsaved)'}
                </Text>
              )}
            </Box>
          }
          actions={
            <Box flexDirection="row" alignItems="center" columnGap="md">
              <LinkButton id="def-save" onPress={() => void saveDefaults($)}>
                {isTerminal ? 'Save' : 'Save as Default'}
              </LinkButton>
              <LinkButton id="def-reset" onPress={() => def && void applyDefaults($, def)}>
                Reset
              </LinkButton>
            </Box>
          }
        >
          <Row
            name="Preset"
            hint="Named sets of these settings, for different needs."
          >
            {active && isPresetChanged ? (
              <LinkButton id="preset-update" onPress={() => void savePreset($, active)}>
                Update
              </LinkButton>
            ) : (
              ''
            )}
            {active ? (
              <LinkButton id="preset-delete" onPress={() => void deletePreset($, active)}>
                Delete
              </LinkButton>
            ) : (
              ''
            )}
            <LinkButton id="preset-new" onPress={() => void update($, presetEdit, v => !v)}>
              {isNaming ? 'Cancel' : 'Save Preset'}
            </LinkButton>
            <Pick id="preset" value={active && presetMap[active] ? active : ''} options={PRESET_OPTS} onPick={v => void applyPreset($, v)} />
          </Row>
          {isNaming && (
            <Box flexDirection="column" rowGap="xs" paddingX="sm" borderStyle="round" borderColor={LINE} paddingY="xs">
              <Text size="caption" weight="medium">New preset from the settings below</Text>
              <Input
                key="preset-name"
                autoFocus
                placeholder={`Name, up to ${PRESET_MAX} characters`}
                submitLabel="save"
                onSubmit={v => void savePreset($, v)}
              />
              <Hint>{`Enter saves. Up to ${PRESET_MAX} characters. Using an existing name replaces that preset. Includes MCP servers on/off.`}</Hint>
            </Box>
          )}
          <Row name="Caveman Level" hint={CAVE_HINTS[cave] ?? ''}>
            <Pick id="caveman" value={String(cave)} options={LEVELS} onPick={v => void setCaveman($, Number(v))} />
          </Row>
          <Row name="Auto-Compact" hint="Keeps your plan, tasks and decisions in full.">
            <Pick id="auto-wait" value={String(waitMin)} options={WAITS} onPick={v => void update($, cooldown, () => Number(v))} />
            <Pick id="auto-compact" value={String(AUTO_AT.some(o => o.v === String(thr)) ? thr : 0)} options={AUTO_AT} onPick={v => void setThreshold($, Number(v))} />
          </Row>
          <Row name="Loop Detector" hint="Stops the same failing call after 3 failures in a row and asks Claude to rethink.">
            <Power id="loop" isOn={x.loop} onPress={() => setX({ loop: !x.loop })} />
          </Row>

          <SetGroup id="set-shorten" title="Shorten Prompt" status={onCount([isRewriteOn, isFillerOn])}>
            <Row name="AI Rewrite" hint="A model rewrites your prompt shorter, only when the saving beats the cost.">
              <Power id="rewrite" isOn={isRewriteOn} onPress={() => void update($, rewrite, v => !v)} />
            </Row>
            <Row name="Rewrite Model" hint="Smaller models cost less.">
              <Pick id="shorten-model" value={shortenWith} options={withCurrent(MODELS, shortenWith)} onPick={v => void update($, shortenModel, () => v)} />
            </Row>
            <Row name="Remove Filler" hint={'Script-based, no model: removes words like "um", "you know" and "like,". May cause unintended deletions.'}>
              <Power id="filler" isOn={isFillerOn} onPress={() => void update($, filler, v => !v)} />
            </Row>
          </SetGroup>

          <SetGroup id="set-guards" title="Read Guards" status={onCount([x.ignore, x.bigRead, x.repeatRead, x.diffRead])}>
            <Row name="Ignore List" hint="Skips node_modules, build output, lock files, minified files and logs. Asking again reads it.">
              <Power id="ignore" isOn={x.ignore} onPress={() => setX({ ignore: !x.ignore })} />
            </Row>
            {x.ignore && (
              <Box flexDirection="column" paddingX="sm" rowGap="xs">
                <Text size="caption" weight="medium">Also ignore</Text>
                <Input
                  key="ignore-list"
                  rows={5}
                  placeholder={'One per line, e.g.\nvendor/\n*.csv\ngenerated.ts'}
                  value={x.ignoreList}
                  submitLabel="save"
                  onInput={v => setX({ ignoreList: v })}
                  onSubmit={v => setX({ ignoreList: v.trim() })}
                />
                <Hint>One per line (commas work too). A name ending in / is a folder; * matches any name. Saves as you type.</Hint>
                <Hint>Always ignored: {IGNORE_PRESET.join(' ')}</Hint>
              </Box>
            )}
            <Row name="Large File Guard" hint="Asks Claude to read only the part it needs of a big file. Asking again reads it all.">
              <Pick id="big-at" value={String(x.bigReadAt)} options={BIG_AT} onPick={v => setX({ bigReadAt: Number(v) })} />
              <Power id="big" isOn={x.bigRead} onPress={() => setX({ bigRead: !x.bigRead })} />
            </Row>
            <Row name="Repeat Read Guard" hint="Skips re-reading a file that has not changed since Claude read it. Asking again reads it.">
              <Power id="repeat" isOn={x.repeatRead} onPress={() => setX({ repeatRead: !x.repeatRead })} />
            </Row>
            <Row name="Diff on Re-read" hint="When a file changed since Claude read it, sends only the change. Asking again reads it all.">
              <Power id="diff" isOn={x.diffRead} onPress={() => setX({ diffRead: !x.diffRead })} />
            </Row>
          </SetGroup>

          <SetGroup
            id="set-clean"
            title="Clean Terminal Output"
            status={x.clean ? onCount(Object.values(x.cleanRules)) : 'off'}
            control={<Power id="clean" isOn={x.clean} onPress={() => setX({ clean: !x.clean })} />}
          >
            <Hint>Script-based, no model. Output under ~1k tokens is left alone, and error and warning lines are always kept.</Hint>
            {CLEAN_RULES.map(c => (
              <Row name={c.name} hint={c.hint}>
                <Power id={`clean-${c.id}`} isOn={x.clean && x.cleanRules[c.id]} onPress={() => setRule(c.id)} />
              </Row>
            ))}
          </SetGroup>

          <SetGroup id="set-sum" title="Summaries" status={onCount([sq, x.sumSearch, x.sumWeb, x.sumMcp])}>
            <Row name="Summary Model" hint="Used for every summary here. Summaries can drop a detail Claude needed.">
              <Pick id="squeeze-model" value={squeezeWith} options={withCurrent(MODELS, squeezeWith)} onPick={v => void update($, squeezeModel, () => v)} />
            </Row>
            <Row name="Terminal Output" hint="Shell output over ~1.5k tokens, after cleanup.">
              <Power id="sq" isOn={sq} onPress={() => void setSqueeze($, !sq)} />
            </Row>
            <Row name="Search Results" hint="Long Grep results with matching lines.">
              <Power id="sum-search" isOn={x.sumSearch} onPress={() => setX({ sumSearch: !x.sumSearch })} />
            </Row>
            <Row name="Web Pages" hint="Long pages Claude fetches.">
              <Power id="sum-web" isOn={x.sumWeb} onPress={() => setX({ sumWeb: !x.sumWeb })} />
            </Row>
            <Row name="Connector Results" hint="Long results from connectors and other MCP servers.">
              <Power id="sum-mcp" isOn={x.sumMcp} onPress={() => setX({ sumMcp: !x.sumMcp })} />
            </Row>
          </SetGroup>
        </Card>

        <Card
          title={
            <Button key="mcp-fold" plain onPress={() => void update($, mcpOpen, v => !v)}>
              <Text size="footnote" weight="semibold" dimColor>
                {`${isMcpOpen ? '▾' : '▸'} MCP SERVERS${hiddenCount ? ` · ${hiddenCount} OFF` : ''}`}
              </Text>
            </Button>
          }
          actions={<Hint>~{k(activeTokens)} per request</Hint>}
        >
          {isMcpOpen && list.length === 0 && <Hint>None seen yet. They appear after the first turn.</Hint>}
          {isMcpOpen && list.length > 0 && (
            <Box flexDirection="column" rowGap="md">
              {extra.length > 0 && (
                <Group
                  id="extra"
                  title="ADDED BY YOU"
                  count={extra.length}
                  tokens={extra.filter(n => !hidden.includes(n)).reduce((n, x) => n + tokOf(x), 0)}
                  actions={groupActions('extra', extra, extra.some(isUnnamed))}
                >
                  {extra.map(name => (
                    <McpRow name={name} />
                  ))}
                </Group>
              )}
              {builtIn.length > 0 && (
                <Group
                  id="builtin"
                  title="BUILT INTO CLAUDE"
                  count={builtIn.length}
                  tokens={builtIn.filter(n => !hidden.includes(n)).reduce((n, x) => n + tokOf(x), 0)}
                  actions={groupActions('builtin', builtIn)}
                >
                  {builtIn.map(name => (
                    <McpRow name={name} />
                  ))}
                </Group>
              )}
              {appServers.length > 0 && (
                <Group id="app" title="ALWAYS ON" count={appServers.length} tokens={appTokens}>
                  <Hint>The Claude app runs on these, so they can't be turned off.</Hint>
                  {appServers.map(name => (
                    <Box flexDirection="row" justifyContent="space-between" alignItems="center">
                      <Box flexDirection="column" flexShrink={1}>
                        <Text dimColor>{APP_WHY[name]?.[0] ?? name.replace(/^ccd_/, '').replace(/_/g, ' ')}</Text>
                        <Hint>{APP_WHY[name]?.[1] ?? 'part of the Claude app'}</Hint>
                      </Box>
                      <Text size="caption" dimColor tabular>
                        ~{k(tokOf(name))}
                      </Text>
                    </Box>
                  ))}
                </Group>
              )}
              <Hint>Click a server to turn it off (red) or back on (green). Applies from your next message, and re-caches the chat once.</Hint>
            </Box>
          )}
        </Card>

        <Card
          title={
            <Button key="audit-fold" plain onPress={() => foldGroup('audit')}>
              <Text size="footnote" weight="semibold" dimColor>
                {`${isGroupOpen('audit') ? '▾' : '▸'} CONTEXT AUDIT${fixes ? ` · ${fixes} TO FIX` : ''}`}
              </Text>
            </Button>
          }
          actions={<Hint>{au ? `~${k(au.total)} sent every message` : ''}</Hint>}
        >
          {isGroupOpen('audit') && (
            <Box flexDirection="column" rowGap="md">
              <Group
                id="aud-where"
                title="WHERE THE CONTEXT GOES"
                count={s ? Math.min(6, s.rows.length) : 0}
                tokens={s?.tokens ?? 0}
                actions={
                  <LinkButton id="refresh" onPress={() => void refresh($, false)}>
                    ↻ Refresh
                  </LinkButton>
                }
              >
                {s ? (
                  s.rows.slice(0, 6).map(r => <Meter label={r.name} value={r.tokens} max={Math.max(1, s.tokens)} valueText={k(r.tokens)} />)
                ) : (
                  <Hint>Reading…</Hint>
                )}
              </Group>

              <Group
                id="aud-every"
                title={`SENT WITH EVERY MESSAGE${instrFixes ? ` · ${instrFixes} TO FIX` : ''}`}
                count={(au?.items.length ?? 0) + (caveInChat > 0 ? 1 : 0)}
                tokens={everyTotal}
              >
                {caveInChat > 0 && (
                  <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md">
                    <Box flexDirection="column" flexShrink={1}>
                      <Text>This plugin: caveman notes</Text>
                      <Hint>In the chat since the last compact, re-read from cache each turn.</Hint>
                    </Box>
                    <Text size="caption" dimColor tabular>
                      ~{k(caveInChat)}
                    </Text>
                  </Box>
                )}
                {au && au.items.length ? (
                  au.items.map(it => (
                    <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md">
                      <Box flexDirection="column" flexShrink={1}>
                        <Text>{it.name}</Text>
                        <Hint>{it.kind}</Hint>
                      </Box>
                      <Box flexDirection="row" alignItems="center" columnGap="md" flexShrink={0}>
                        {it.kind === 'Instructions file' && it.tokens >= 1500 ? (
                          <LinkButton id={`trim-${it.name}`} onPress={() => void suggest($, trimAsk(it.path ?? it.name, it.tokens))}>
                            Suggest Trims
                          </LinkButton>
                        ) : (
                          ''
                        )}
                        <Text size="caption" tabular color={it.tokens >= 3000 ? 'warning' : undefined} dimColor={it.tokens < 3000}>
                          ~{k(it.tokens)}
                        </Text>
                      </Box>
                    </Box>
                  ))
                ) : (
                  <Hint>Shown after the next turn.</Hint>
                )}
              </Group>

              <Group id="aud-skills" title={`SKILLS${skillFixes ? ` · ${skillFixes} TO FIX` : ''}`} count={skillCount} tokens={skillTotal}>
                {owners.length ? (
                  <Box flexDirection="column" rowGap="sm">
                    {owners.map(o => (
                      <Group
                        id={`aud-sk-${o.id}`}
                        title={`${o.label.toUpperCase()}${ownerFixes(o) ? ` · ${ownerFixes(o)} TO FIX` : ''}`}
                        count={o.rows.length}
                        tokens={o.tokens}
                      >
                        {o.isUnused && (
                          <Text size="caption" color="warning">
                            {`None used in ${trackDays} days. ${o.isPlugin ? 'Turn the plugin off with /plugin' : 'Remove the ones you don\u2019t need'} to save ~${k(o.tokens)} per message.`}
                          </Text>
                        )}
                        {o.rows.map(r => (
                          <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md">
                            <Box flexDirection="column" flexShrink={1}>
                              <Text>{r.name}</Text>
                              <Text size="caption" color={r.isWordy || r.isUnused ? 'warning' : undefined} dimColor={!r.isWordy && !r.isUnused}>
                                {[
                                  r.lastUsed ? `Used ${ago(r.lastUsed)}` : r.isUnused ? `Not used in ${trackDays} days` : 'Not used yet',
                                  r.isWordy ? 'long description' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Text>
                            </Box>
                            <Box flexDirection="row" alignItems="center" columnGap="md" flexShrink={0}>
                              {r.isWordy ? (
                                <LinkButton id={`shorten-skill-${r.name}`} onPress={() => void suggest($, skillAsk(r.name, r.tokens))}>
                                  Shorten
                                </LinkButton>
                              ) : (
                                ''
                              )}
                              <Text size="caption" tabular color={r.tokens >= 300 ? 'warning' : undefined} dimColor={r.tokens < 300}>
                                ~{k(r.tokens)}
                              </Text>
                            </Box>
                          </Box>
                        ))}
                      </Group>
                    ))}
                    <Hint>{`Tokens are each skill's name and description, sent with every message. Use is counted since ${trackDays ? `${trackDays} days ago` : 'today'}. Shorten puts a request in your prompt box to review before sending.`}</Hint>
                  </Box>
                ) : (
                  <Hint>Shown after the next turn.</Hint>
                )}
              </Group>
            </Box>
          )}
        </Card>

        <Card
          title={
            <Button key="procs-fold" plain onPress={() => foldGroup('procs')}>
              <Text size="footnote" weight="semibold" dimColor>
                {`${isGroupOpen('procs') ? '▾' : '▸'} LEFTOVER PROCESSES${pr?.list.length ? ` · ${pr.list.length}` : ''}`}
              </Text>
            </Button>
          }
          actions={
            <Text size="caption" tabular color={procMb >= 500 ? 'warning' : undefined} dimColor={procMb < 500}>
              {pr ? (pr.list.length ? `~${procMb} MB` : 'none') : '…'}
            </Text>
          }
        >
          {isGroupOpen('procs') && (
            <Box flexDirection="column" rowGap="xs" paddingX="sm">
              <Box flexDirection="row" justifyContent="space-between" alignItems="center">
                <Hint>{pr ? `Checked ${new Date(pr.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Not checked yet'}</Hint>
                <Box flexDirection="row" alignItems="center" columnGap="md">
                  <LinkButton id="procs-scan" onPress={() => void scanProcs($)}>
                    ↻ Scan
                  </LinkButton>
                  {pr && pr.list.length > 1 ? (
                    <LinkButton
                      id="procs-close-all"
                      onPress={() => {
                        if (Date.now() < closeAllUntil) {
                          closeAllUntil = 0
                          void closeProcs($, pr.list.map(p => p.pid))
                        } else {
                          closeAllUntil = Date.now() + 5000
                          $.ui.toast(`Press Close All again within 5 s to close ${pr.list.length} processes (~${procMb} MB).`)
                        }
                      }}
                    >
                      Close All
                    </LinkButton>
                  ) : (
                    ''
                  )}
                </Box>
              </Box>
              {pr?.error && <Hint>Could not scan: {pr.error}</Hint>}
              {pr && !pr.error && pr.list.length === 0 && <Hint>None found. Every Claude and MCP process belongs to a live session.</Hint>}
              {pr?.list.map(p => (
                <Box flexDirection="row" justifyContent="space-between" alignItems="center" columnGap="md">
                  <Box flexDirection="column" flexShrink={1}>
                    <Text>{`${p.name.replace(/\.exe$/i, '')} · ${p.mb} MB · ${p.ageH >= 48 ? `${Math.round(p.ageH / 24)} days` : `${p.ageH} h`} old`}</Text>
                    <Hint>{p.cmd.length > 70 ? `${p.cmd.slice(0, 70)}…` : p.cmd}</Hint>
                  </Box>
                  <LinkButton id={`proc-close-${p.pid}`} onPress={() => void closeProcs($, [p.pid])}>
                    Close
                  </LinkButton>
                </Box>
              ))}
              <Hint>Claude, MCP server and helper processes whose session has ended but are still running. Live sessions are never listed.</Hint>
            </Box>
          )}
        </Card>

        <Card
          title={
            <Button key="details-fold" plain onPress={() => void update($, detailsOpen, v => !v)}>
              <Text size="footnote" weight="semibold" dimColor>
                {`${isDetailsOpen ? '▾' : '▸'} SAVED TOKENS`}
              </Text>
            </Button>
          }
          actions={
            <Text size="caption" color="success" tabular>
              ↓ ~{k(Math.max(0, total))} this session
            </Text>
          }
        >
          <Box flexDirection="column" rowGap="xs" paddingX="sm">
            <Hint>
              ~{k(per.today)} today · ~{k(per.week)} this week · ~{k(per.month)} this month
            </Hint>
            {isDetailsOpen && (
              <Box flexDirection="column" rowGap="xs">
                <Hint>{parts.length ? `This session: ${parts.join(' · ')}` : 'Nothing saved yet this session.'}</Hint>
                {(sv.caveRule ?? 0) > 0 && (
                  <Text size="caption" color={caveNet < 0 ? 'warning' : undefined} dimColor={caveNet >= 0}>
                    {`Caveman: ~${k(sv.caveman)} shorter replies (est.) − ~${k(sv.caveRule ?? 0)} rule cost = ${caveNet >= 0 ? '' : '−'}~${k(Math.abs(caveNet))} net${caveNet < 0 ? '. Costing more than it saves: try a lower level.' : ''}`}
                  </Text>
                )}
                {sv.haiku > 0 && (
                  <Hint>
                    Helper models used {k(sv.haiku)} tokens · net ~{k(net)}
                  </Hint>
                )}
              </Box>
            )}
          </Box>
        </Card>
      </Box>
    )
  })
}
