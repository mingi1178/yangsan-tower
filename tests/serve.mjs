/** Local-only QA host for the Vite test build. No instrumentation is shipped in dist. */
import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { resolve, extname, sep } from 'node:path'
const port = Number(process.env.PORT || 5189)
const root = resolve(process.env.BENCH || 'work/bench')
const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  json: 'application/json',
  glb: 'model/gltf-binary',
  gz: 'application/octet-stream',
}
const cache = new Map()
await mkdir('work/probe', { recursive: true })
const server = createServer(async (req, res) => {
  const host = req.headers.host
  if (!['127.0.0.1', 'localhost', '10.0.2.2'].includes(host?.split(':')[0]))
    return res.writeHead(400).end()
  const url = new URL(req.url, 'http://' + host)
  let path
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return res.writeHead(400).end()
  }
  if (req.method === 'POST' && path === '/__report') {
    if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
      return res.writeHead(403).end()
    const name = url.searchParams.get('name')
    if (!/^(ios|android|safari|webkit|desktop)-[a-z0-9-]{1,30}$/.test(name || ''))
      return res.writeHead(400).end()
    try {
      let text = ''
      for await (const chunk of req) {
        text += chunk
        if (text.length > 150000) throw new Error('too large')
      }
      const result = JSON.parse(text)
      await writeFile('work/probe/' + name + '.json', JSON.stringify(result, null, 2) + '\n')
      console.log(name, result.state, Object.keys(result.cases || {}).join(','), result.error || '')
      return res.writeHead(204).end()
    } catch {
      return res.writeHead(400).end()
    }
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
  const probe = path === '/__qa'
  const file = resolve(root, '.' + (probe || path === '/' ? '/index.html' : path))
  if (!file.startsWith(root + sep)) return res.writeHead(404).end()
  try {
    const ext = extname(file).slice(1)
    const zipped =
      /^(html|css|js|mjs|json|glb|svg)$/.test(ext) && req.headers['accept-encoding']?.includes('gzip')
    const key = path + '-' + zipped
    const source = path === '/probe.mjs' ? 'tests/probe.mjs' : file
    const { mtimeMs } = await stat(source)
    const prior = cache.get(key)
    let bytes = prior?.mtimeMs === mtimeMs ? prior.bytes : null
    if (!bytes) {
      bytes = await readFile(source)
      if (probe)
        bytes = Buffer.from(
          bytes
            .toString()
            .replace('</body>', '<script type="module" src="/probe.mjs"></script></body>'),
        )
      if (zipped) bytes = gzipSync(bytes, { level: 7 })
      if (!probe && path !== '/probe.mjs') cache.set(key, { bytes, mtimeMs })
    }
    const headers = {
      'Content-Type': types[ext] ?? 'application/octet-stream',
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      Vary: 'Accept-Encoding',
    }
    if (zipped) headers['Content-Encoding'] = 'gzip'
    res.writeHead(200, headers)
    res.end(req.method === 'HEAD' ? null : bytes)
  } catch {
    res.writeHead(404).end()
  }
})
server.listen(port, '127.0.0.1', () => console.log('Viewer QA on http://127.0.0.1:' + port))
