import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { listPages, pageJsFiles } from './page-files.mjs'

export class MissingMapError extends Error {
  constructor(files) {
    super(`缺少映射：${files.join('、')}`)
    this.files = files
  }
}

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex')

export function normalizeSource(source) {
  return source.replace(/^webpack:\/\/[^/]*\//, '').replace(/^\.\//, '')
}

export function readMapSources(dist, jsFile) {
  const mapPath = path.join(dist, `${jsFile}.map`)
  if (!fs.existsSync(mapPath)) throw new MissingMapError([jsFile])
  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'))
  const out = {}
  map.sources.forEach((s, i) => {
    const key = normalizeSource(s)
    if (key.includes('?')) return
    const content = map.sourcesContent ? map.sourcesContent[i] : null
    out[key] = sha1(content == null ? `(无源码)${key}` : content)
  })
  return out
}

export function pageSources(dist, page) {
  const merged = {}
  const missing = []
  for (const f of pageJsFiles(dist, page)) {
    try {
      Object.assign(merged, readMapSources(dist, f))
    } catch (e) {
      if (!(e instanceof MissingMapError)) throw e
      missing.push(...e.files)
    }
  }
  if (missing.length) throw new MissingMapError(missing)
  return merged
}

export function sameSources(a, b) {
  const ka = Object.keys(a).sort()
  const kb = Object.keys(b).sort()
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k])
}

export function affectedPages(prevDist, curDist) {
  const prevPages = new Set(listPages(prevDist))
  const curPages = listPages(curDist)
  const changed = []
  const added = []
  for (const p of curPages) {
    if (!prevPages.has(p)) {
      added.push(p)
    } else if (!sameSources(pageSources(prevDist, p), pageSources(curDist, p))) {
      changed.push(p)
    }
  }
  const removed = [...prevPages].filter((p) => !curPages.includes(p)).sort()
  return { changed, added, removed }
}
