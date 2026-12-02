import { expect, test } from 'claude-code/testing'

// The engine stand-ins: a file of a given size and modified time, and a Read that answers.
function engine(on: any, file: { size: number; mtimeMs: number }) {
  on('fs.stat', () => ({ value: { kind: 'file', size: file.size, mtimeMs: file.mtimeMs, isLink: false } }))
  on('tool.call', () => ({ result: { type: 'text', file: { filePath: '/a.ts', content: 'x' } } }))
  // The plugin's own store, where the savings log is kept.
  const store = new Map<string, unknown>()
  on('store.get', (_: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('store.keys', () => ({ value: [...store.keys()] }))
}

test('a big whole-file read is refused once, then goes through when asked again', async ($, on) => {
  engine(on, { size: 200_000, mtimeMs: 1 })

  const first = await $.tool.call({ tool: 'Read', file_path: '/big.ts' } as any)
  expect(first.deny).toContain('Read only the part you need')

  const second = await $.tool.call({ tool: 'Read', file_path: '/big.ts' } as any)
  expect(second.deny).toBe(undefined)
})

test('a ranged read of a big file is never refused', async ($, on) => {
  engine(on, { size: 200_000, mtimeMs: 1 })

  const r = await $.tool.call({ tool: 'Read', file_path: '/big2.ts', offset: 1, limit: 50 } as any)
  expect(r.deny).toBe(undefined)
})

test('re-reading an unchanged file is refused once, then goes through', async ($, on) => {
  engine(on, { size: 400, mtimeMs: 5 })

  expect((await $.tool.call({ tool: 'Read', file_path: '/small.ts' } as any)).deny).toBe(undefined)
  expect((await $.tool.call({ tool: 'Read', file_path: '/small.ts' } as any)).deny).toContain('has not changed')
  expect((await $.tool.call({ tool: 'Read', file_path: '/small.ts' } as any)).deny).toBe(undefined)
})

test('a file that changed is read again without a refusal', async ($, on) => {
  const file = { size: 400, mtimeMs: 5 }
  engine(on, file)

  expect((await $.tool.call({ tool: 'Read', file_path: '/changed.ts' } as any)).deny).toBe(undefined)
  file.mtimeMs = 6
  expect((await $.tool.call({ tool: 'Read', file_path: '/changed.ts' } as any)).deny).toBe(undefined)
})

test('an edit to a file clears it, so the next read goes through', async ($, on) => {
  engine(on, { size: 400, mtimeMs: 5 })

  expect((await $.tool.call({ tool: 'Read', file_path: '/edited.ts' } as any)).deny).toBe(undefined)
  await $.tool.call({ tool: 'Edit', file_path: '/edited.ts', old_string: 'a', new_string: 'b' } as any)
  expect((await $.tool.call({ tool: 'Read', file_path: '/edited.ts' } as any)).deny).toBe(undefined)
})
