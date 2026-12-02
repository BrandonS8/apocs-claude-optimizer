export type Row = { name: string; tokens: number }
export type Snapshot = { tokens: number; window: number; percent: number; rows: Row[]; usd: number; autoAt?: number }
export type Saved = { squeeze: number; compact: number; mcp: number }
/** Running savings for this session, in tokens. `haiku` is what the helpers spent on Haiku. */
export type Savings = {
  squeeze: number
  compact: number
  /** Rough size of the hidden MCP tool definitions, per request, right now. */
  mcp: number
  /** Hidden MCP tool text kept out of requests so far (counted once per turn). */
  mcpTotal: number
  /** Estimated reply tokens the caveman level avoided, minus the rule's own tokens. */
  caveman: number
  /** Tokens kept out of context by the read guards. */
  guard: number
  /** Tokens cut from terminal output by Clean Terminal Output (no model). */
  clean?: number
  /** Tokens the caveman rule notes cost: each send, plus a tenth of them per later turn (cache reads). */
  caveRule?: number
  /** Tokens cut from your messages by "Shorten my message". */
  tighten: number
  /** Haiku tokens spent by the output summarizer and the message shortener. */
  haiku: number
}
export type Periods = { today: number; week: number; month: number }
/** Read guards, extra summaries and their settings. */
export type Extras = {
  bigRead: boolean
  /** Tokens above which a whole-file read is refused once. */
  bigReadAt: number
  repeatRead: boolean
  sumSearch: boolean
  sumWeb: boolean
  sumMcp: boolean
  /** Ignore List: refuse reads of, and hide search hits in, generated and vendored files. */
  ignore: boolean
  /** Your own ignore patterns, comma-separated, on top of the preset. */
  ignoreList: string
  /** Send only what changed when Claude re-reads a file that changed under it. */
  diffRead: boolean
  /** Clean Terminal Output, and which of its rules run. */
  clean: boolean
  cleanRules: CleanRules
  /** Loop Detector: stop the same failing call after three failures in a row. */
  loop: boolean
}
/** Clean Terminal Output rules. */
export type CleanRules = { ansi: boolean; repeats: boolean; tests: boolean; installs: boolean; headTail: boolean }
/** One thing sent with every message: an instructions file, or the skill, agent or command list. */
export type AuditItem = { name: string; path?: string; kind: string; tokens: number }
/** A leftover process: its pid, name, memory in MB, age in hours and command line. */
export type Proc = { pid: number; name: string; mb: number; ageH: number; cmd: string }
export type Procs = { at: number; list: Proc[]; error?: string }
/** One skill in the listing: its name, the plugin it comes from, where it is defined, and its tokens. */
export type AuditSkill = { name: string; plugin?: string; source: string; tokens: number }
export type Audit = { items: AuditItem[]; total: number; skills: AuditSkill[] }
/** The last turn's prompt cache: tokens read from cache, written to it, and sent fresh. */
export type Cache = { read: number; write: number; fresh: number }
/** Settings a new session starts with. */
export type Defaults = {
  caveman: number
  squeeze: boolean
  threshold: number
  off: string[]
  /** Shorten my message: strip spoken filler words locally (free). */
  filler: boolean
  /** Shorten my message: allow the AI rewrite step. */
  rewrite: boolean
  /** Model alias for the rewrite: haiku (default), sonnet or opus. */
  shortenModel: string
  /** Model alias for terminal-output summaries: haiku (default), sonnet or opus. */
  squeezeModel: string
  /** Minutes to wait between automatic compacts. */
  cooldown: number
  extras: Extras
}
/** When the caveman rule was last put into the chat: at which level and which turn. */
export type CaveSent = { level: number; turn: number }
/** Per MCP server: rough tokens its tool definitions add to each request, and how many tools it has. */
export type McpInfo = Record<string, { tokens: number; tools: number; sample?: string; hint?: string }>

declare module 'claude-code' {
  interface PluginState {
    'apocs-optimizer': {
      snap: Shaped<Snapshot | null>
      servers: Shaped<string[]>
      mcpInfo: Shaped<McpInfo>
      off: Shaped<string[]>
      threshold: Shaped<number>
      alerted: Shaped<number>
      caveman: Shaped<number>
      squeeze: Shaped<boolean>
      savings: Shaped<Savings>
      defaults: Shaped<Defaults | null>
      ready: Shaped<boolean>
      turns: Shaped<number>
      caveSent: Shaped<CaveSent>
      composeOk: Shaped<boolean>
      model: Shaped<string>
      /** Names worked out for connectors that arrive under an id, by server id. */
      names: Shaped<Record<string, string>>
      /** Whether the MCP server list in the panel is unfolded. Starts folded. */
      mcpOpen: Shaped<boolean>
      /** Shorten Prompt: '' idle, 'busy' while the model rewrites, 'done' while Undo is offered. */
      shortenState: Shaped<string>
      /** Whether the panel's details card is unfolded. Starts folded. */
      detailsOpen: Shaped<boolean>
      /** Which groups in the panel are unfolded: MCP groups, settings groups and the Instructions card. */
      mcpGroups: Shaped<string[]>
      cooldown: Shaped<number>
      extras: Shaped<Extras>
      cache: Shaped<Cache | null>
      /** What is sent with every message, for the Instructions card. */
      audit: Shaped<Audit | null>
      /** The preset last applied or saved this session; '' for none. Presets themselves are in the store. */
      activePreset: Shaped<string>
      /** Whether the new-preset name box is open. */
      presetEdit: Shaped<boolean>
      /** Leftover Claude and MCP processes from the last scan. */
      procs: Shaped<Procs | null>
      /** How much the context grew over the last turn, in tokens. */
      lastTurn: Shaped<number | null>
      filler: Shaped<boolean>
      rewrite: Shaped<boolean>
      shortenModel: Shaped<string>
      squeezeModel: Shaped<string>
      /** Tokens saved today, this week (from Monday) and this month, across sessions. */
      periods: Shaped<Periods>
      /** Which menu card is open above the band: '' for none. */
      menu: Shaped<string>
    }
  }
}
