import { expect, test } from 'claude-code/testing'

function store(on: any) {
  const m = new Map<string, unknown>()
  on('store.get', (_: any, e: any) => ({ value: m.get(e.key) }))
  on('store.set', (_: any, e: any) => (m.set(e.key, e.value), { value: undefined }))
  on('store.keys', () => ({ value: [...m.keys()] }))
}

test('the ignore list refuses a lock file once, then lets it through', async ($, on) => {
  store(on)
  on('fs.stat', () => ({ value: { kind: 'file', size: 4000, mtimeMs: 1, isLink: false } }))
  on('tool.call', () => ({ result: { type: 'text', file: { filePath: '/p/package-lock.json', content: 'x' } } }))
  expect((await $.tool.call({ tool: 'Read', file_path: '/p/package-lock.json' } as any)).deny).toContain('ignore list')
  expect((await $.tool.call({ tool: 'Read', file_path: '/p/package-lock.json' } as any)).deny).toBe(undefined)
  expect((await $.tool.call({ tool: 'Read', file_path: '/p/node_modules/a/index.js' } as any)).deny).toContain('node_modules/')
  expect((await $.tool.call({ tool: 'Read', file_path: '/p/src/app.ts' } as any)).deny).toBe(undefined)
})

test('glob results under ignored folders are hidden', async ($, on) => {
  store(on)
  on('tool.call', () => ({ result: { filenames: ['/p/src/a.ts', '/p/node_modules/x/a.ts', '/p/dist/a.js'], numFiles: 3, durationMs: 1, truncated: false } }))
  const r = await $.tool.call({ tool: 'Glob', pattern: '**/a.*' } as any)
  const files = (r.result as any).filenames as string[]
  expect(files[0]).toBe('/p/src/a.ts')
  expect(files.some(f => f.includes('node_modules'))).toBe(false)
})

test('a file changed outside Claude is sent as a diff', async ($, on) => {
  store(on)
  const file = { size: 100, mtimeMs: 1, content: Array.from({ length: 50 }, (_, i) => `line ${i}`).join('\n') }
  on('fs.stat', () => ({ value: { kind: 'file', size: file.size, mtimeMs: file.mtimeMs, isLink: false } }))
  on('tool.call', () => ({ result: { type: 'text', file: { filePath: '/d.ts', content: file.content, numLines: 50, startLine: 1, totalLines: 50 } } }))
  await $.tool.call({ tool: 'Read', file_path: '/d.ts' } as any)
  file.content = file.content.replace('line 20', 'line twenty')
  file.mtimeMs = 2
  const r = await $.tool.call({ tool: 'Read', file_path: '/d.ts' } as any)
  const out = (r.result as any).file.content as string
  expect(out).toContain('changed since you read it')
  expect(out).toContain('- line 20')
  expect(out).toContain('+ line twenty')
  expect(out.includes('line 45')).toBe(false)
  // Asking again gets the whole file.
  const again = await $.tool.call({ tool: 'Read', file_path: '/d.ts' } as any)
  expect((again.result as any).file.content).toContain('line 45')
})

test('the same failing call is stopped after three failures, then allowed', async ($, on) => {
  store(on)
  on('tool.call', () => ({ result: { stdout: '', stderr: 'boom', interrupted: false }, isError: true }))
  const call = { tool: 'Bash', command: 'npm run broken' } as any
  for (let i = 0; i < 3; i++) expect((await $.tool.call(call)).deny).toBe(undefined)
  expect((await $.tool.call(call)).deny).toContain('failed 3 times in a row')
  expect((await $.tool.call(call)).deny).toBe(undefined)
})

test('terminal output is cleaned without losing errors', async ($, on) => {
  store(on)
  const noisy = [
    ...Array.from({ length: 120 }, (_, i) => `  ✓ test number ${i} passes`),
    ...Array.from({ length: 40 }, () => 'npm http fetch GET 200 https://registry.example/pkg'),
    '\x1b[31mError: expected 2 to be 3\x1b[0m',
    ...Array.from({ length: 10 }, () => 'same line again'),
    'Tests: 1 failed, 120 passed',
  ].join('\n')
  on('tool.call', () => ({ result: { stdout: noisy, stderr: '', interrupted: false } }))
  const r = await $.tool.call({ tool: 'Bash', command: 'npm test' } as any)
  const out = (r.result as any).stdout as string
  expect(out).toContain('Error: expected 2 to be 3')
  expect(out).toContain('Tests: 1 failed, 120 passed')
  expect(out).toContain('(repeated 10×)')
  expect(out.includes('test number 5 passes')).toBe(false)
  expect(out.includes('\x1b[')).toBe(false)
  expect(out).toContain('# full-output')
})

test('"# full-output" skips the cleanup', async ($, on) => {
  store(on)
  const noisy = Array.from({ length: 300 }, (_, i) => `  ✓ test ${i}`).join('\n')
  on('tool.call', () => ({ result: { stdout: noisy, stderr: '', interrupted: false } }))
  const r = await $.tool.call({ tool: 'Bash', command: 'npm test # full-output' } as any)
  expect(r.result === undefined || (r.result as any).stdout === noisy).toBe(true)
})
