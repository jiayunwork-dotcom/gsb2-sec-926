import fs from 'node:fs'
import path from 'node:path'

const SCRIPT_RE = /<script[^>]*\ssrc="([^"]+)"/g
const CHUNK_MAP_RE = /"js\/"\s*\+\s*\w+\s*\+\s*"\."\s*\+\s*\{([^}]*)\}\s*\[/
const CHUNK_ONE_RE = /"js\/"\s*\+\s*\w+\s*\+\s*"\.([0-9a-f]+)\.js"/
const CHUNK_LOAD_RE = /\.e\(\s*["']?([\w-]+)["']?\s*\)/g

export function listPages(dist) {
  return fs.readdirSync(dist).filter((f) => f.endsWith('.html')).sort()
}

export function pageScripts(dist, page) {
  const html = fs.readFileSync(path.join(dist, page), 'utf8')
  return [...html.matchAll(SCRIPT_RE)].map((m) => m[1].replace(/^\.?\//, ''))
}

export function asyncScripts(source) {
  const m = source.match(CHUNK_MAP_RE)
  if (m) {
    return [...m[1].matchAll(/["']?([\w-]+)["']?\s*:\s*"([0-9a-f]+)"/g)].map((x) => `js/${x[1]}.${x[2]}.js`)
  }
  const one = source.match(CHUNK_ONE_RE)
  if (!one) return []
  const ids = new Set([...source.matchAll(CHUNK_LOAD_RE)].map((x) => x[1]))
  return [...ids].map((id) => `js/${id}.${one[1]}.js`)
}

export function pageJsFiles(dist, page) {
  const entries = pageScripts(dist, page)
  const files = new Set(entries)
  for (const f of entries) {
    const p = path.join(dist, f)
    if (!fs.existsSync(p)) continue
    for (const a of asyncScripts(fs.readFileSync(p, 'utf8'))) {
      if (fs.existsSync(path.join(dist, a))) files.add(a)
    }
  }
  return [...files]
}
