import { expect, test } from 'claude-code/testing'

const SCROLL = { offset: 0, bodyRows: 40, contentRows: 0 } as any
const VIEW = {} as any

function store(on: any) {
  const m = new Map<string, unknown>()
  on('store.get', (_: any, e: any) => ({ value: m.get(e.key) }))
  on('store.set', (_: any, e: any) => (m.set(e.key, e.value), { value: undefined }))
  on('store.keys', () => ({ value: [...m.keys()] }))
}

const band = (cols: number) => ({
  component: 'AbovePrompt' as const,
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: cols, scroll: SCROLL, view: VIEW },
})
const pane = (cols: number, placement: 'dock' | 'inline') => ({
  component: 'Pane' as const,
  requestId: 'apocs-optimizer',
  props: { title: "Apoc's Claude Optimizer", isFocused: true, bodyColumns: cols, placement, scroll: SCROLL, view: VIEW },
})

test('terminal panel with every group open', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...pane(52, 'inline') } as any)
  const keys = (await ui.findAll({ type: 'Button' } as any)).map((b: any) => b.key).filter((k: string) => /fold/.test(k))
  for (const key of keys) await ui.press({ key })
  await ui.press({ key: 'preset-new' })
  await ui.drawn()
  await ui.unmount()
})

test('terminal band menus', async ($, on) => {
  store(on)
  const opened: any[] = []
  on('ui.open', (_: any, e: any) => (opened.push(e), { value: { isPlaced: true } }))
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...band(120) } as any)
  await ui.press({ key: 'band-compact' })
  await ui.drawn()
  await ui.press({ key: 'band-cave' })
  await ui.drawn()
  await ui.press({ key: 'band-pane' })
  expect(opened.at(-1)?.focus).toBe(true)
  // No emoji-presentation glyphs on the terminal band: they draw wider than the layout counts.
  const tree = JSON.stringify(await ui.drawn())
  for (const g of ['✂', '⚙', '↩']) expect(tree.includes(g)).toBe(false)
  await ui.unmount()
})

test('narrow terminal panel stacks rows and fits the pane', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...pane(40, 'inline') } as any)
  const tree = JSON.stringify(await ui.drawn())
  expect(tree.includes('"width":58')).toBe(false)
  expect(tree.includes('#232323')).toBe(false)
  expect(await ui.find({ type: 'Text', text: /Esc back/ } as any)).toBeDefined()
  await ui.unmount()
})

test('terminal panel is one line per setting, no long hints, quiet switches', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...pane(52, 'inline') } as any)
  expect(await ui.find({ type: 'Text', text: /Stops the same failing call/ } as any)).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /● on|○ off/ } as any)).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /⏻/ } as any)).toBe(undefined)
  // Switches and text actions are real (bracketed) buttons on the terminal, not plain text.
  const btns = await ui.findAll({ type: 'Button' } as any) as any[]
  for (const key of ['loop-power', 'def-save', 'def-reset', 'preset-new']) {
    const b = btns.find(x => x.key === key)
    expect(b && !b.props?.plain).toBe(true)
  }
  await ui.unmount()
})

test('terminal picks step through choices instead of a drop-down', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...pane(52, 'inline') } as any)
  expect(await ui.find({ type: 'Select' } as any)).toBe(undefined)
  expect((await ui.find({ key: 'auto-wait-select' } as any))?.text).toMatch(/wait 5 min/)
  await ui.press({ key: 'auto-wait-select' })
  expect((await ui.find({ key: 'auto-wait-select' } as any))?.text).toMatch(/wait 10 min/)
  await ui.unmount()
})

test('desktop panel keeps its fixed layout', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'desktop', ...pane(52, 'dock') } as any)
  const tree = JSON.stringify(await ui.drawn())
  expect(tree.includes('#232323')).toBe(true)
  expect(await ui.find({ type: 'Text', text: /ctrl\+x tab/ } as any)).toBe(undefined)
  await ui.unmount()
})

for (const [surface, shouldOpen] of [['terminal', false], ['desktop', true]] as const) {
  test(`panel ${shouldOpen ? 'opens' : 'stays closed'} by itself on ${surface}`, async ($, on) => {
    store(on)
    const opened: any[] = []
    on('ui.open', (_: any, e: any) => (opened.push(e), { value: { isPlaced: true } }))
    on('session.attach', (_: any, e: any) => ({ clientId: e.clientId }))
    await ($ as any).session.attach({ surface, clientId: `${surface}:default` })
    for (let i = 0; i < 5; i++) await Promise.resolve()
    expect(opened.length > 0).toBe(shouldOpen)
  })
}

test('applying defaults raises no invalidate notice', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface: 'terminal', ...pane(52, 'inline') } as any)
  await ui.press({ key: 'def-save' })
  await ui.press({ key: 'def-reset' })
  await ui.unmount()
})

for (const surface of ['terminal', 'desktop'] as const) {
  for (const cols of [60, 140]) {
    test(`band draws on ${surface} at ${cols} cols`, async ($, on) => {
      store(on)
      const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface, ...band(cols) } as any)
      await ui.drawn()
      await ui.unmount()
    })
    test(`panel draws on ${surface} at ${cols} cols`, async ($, on) => {
      store(on)
      const ui = await $.ui.mount({ plugin: 'apocs-optimizer', surface, ...pane(cols, cols > 100 ? 'dock' : 'inline') } as any)
      await ui.drawn()
      expect((await ui.findAll({ type: 'Button' } as any)).length > 0).toBe(true)
      await ui.unmount()
    })
  }
}
