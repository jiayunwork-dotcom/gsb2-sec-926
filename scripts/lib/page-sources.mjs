import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { listPages, pageJsFiles } from './page-files.mjs'
import { MANIFEST_FILENAME } from './affected-manifest.cjs'

// 历史上这个错误表示“找不到 .map”；现在 .map 只是两种来源依据之一
// （旧发布 dist 带 .map；新发布 dist 带 affected-manifest.json），
// 但测试与命令行都依赖 MissingMapError 这个名字和 files 列表，故保留。
export class MissingMapError extends Error {
  constructor(files) {
    super(
      `缺少脚本的来源依据（旁边没有对应 .map，清单 ${MANIFEST_FILENAME} 中也没有记录）：${files.join('、')}`
    )
    this.name = 'MissingMapError'
    this.files = files
  }
}

const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex')

export function normalizeSource(source) {
  return source.replace(/^webpack:\/\/[^/]*\//, '').replace(/^\.\//, '')
}

// 旧发布 dist 的依据：每个 js 旁边的 .map，取 sources/sourcesContent 的哈希。
export function readMapSources(dist, jsFile) {
  const mapPath = path.join(dist, `${jsFile}.map`)
  if (!fs.existsSync(mapPath)) throw new MissingMapError([jsFile])
  const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'))
  const out = {}
  map.sources.forEach((s, i) => {
    const key = normalizeSource(s)
    // 带 query 的是 vue-loader 拆出的模板/样式等子模块，不是原始源文件；
    // webpack/ 下是运行时生成的样板代码，清单侧不会记录，两边都不纳入比对。
    if (key.includes('?') || key.startsWith('webpack/')) return
    const content = map.sourcesContent ? map.sourcesContent[i] : null
    out[key] = sha1(content == null ? `(无源码)${key}` : content)
  })
  return out
}

// 新发布 dist 的依据：构建时写入的 affected-manifest.json，
// 结构为 { files: { 'js/<chunk>.<hash>.js': { 'src/...': sha1, ... } } }。
export function loadManifest(dist) {
  const manifestPath = path.join(dist, MANIFEST_FILENAME)
  if (!fs.existsSync(manifestPath)) return null
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  } catch {
    return null
  }
}

export function readManifestSources(dist, jsFile, manifest = loadManifest(dist)) {
  const entry = manifest?.files?.[jsFile]
  if (!entry || typeof entry !== 'object') throw new MissingMapError([jsFile])
  return { ...entry }
}

// 单个脚本的依据：优先沿用旧 .map；没有 .map 时读发布清单；都没有则报错。
export function readScriptBasis(dist, jsFile, manifest = loadManifest(dist)) {
  const mapPath = path.join(dist, `${jsFile}.map`)
  if (fs.existsSync(mapPath)) return readMapSources(dist, jsFile)
  return readManifestSources(dist, jsFile, manifest)
}

// 一个页面名下所有脚本合并后的来源指纹；同一页面内缺依据的脚本会全部收集后抛出。
export function pageSources(dist, page) {
  const merged = {}
  const missing = []
  const manifest = loadManifest(dist)
  for (const f of pageJsFiles(dist, page)) {
    try {
      Object.assign(merged, readScriptBasis(dist, f, manifest))
    } catch (e) {
      if (!(e instanceof MissingMapError)) throw e
      missing.push(...e.files)
    }
  }
  if (missing.length) throw new MissingMapError([...new Set(missing)])
  return merged
}

// 跨全部页面收集依据：任何页面、任何脚本拿不到依据都计入 missing，
// 不会在第一个页面就中断——调用方据此一次性列出所有缺依据的脚本。
function collectPageBasis(dist, pages) {
  const byPage = {}
  const missing = []
  const manifest = loadManifest(dist)
  for (const page of pages) {
    byPage[page] = {}
    for (const f of pageJsFiles(dist, page)) {
      try {
        Object.assign(byPage[page], readScriptBasis(dist, f, manifest))
      } catch (e) {
        if (!(e instanceof MissingMapError)) throw e
        missing.push(...e.files)
      }
    }
  }
  return { byPage, missing: [...new Set(missing)] }
}

export function sameSources(a, b) {
  const ka = Object.keys(a).sort()
  const kb = Object.keys(b).sort()
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k])
}

export function affectedPages(prevDist, curDist) {
  const prevPages = new Set(listPages(prevDist))
  const curPages = listPages(curDist)
  const commonPages = curPages.filter((p) => prevPages.has(p))

  // 先把两侧所有共有页面的依据取齐；只要有任何脚本缺依据就整体失败，
  // 绝不把“拿不到依据”当成“没有变化”。
  const prevBasis = collectPageBasis(prevDist, commonPages)
  const curBasis = collectPageBasis(curDist, commonPages)
  const missing = [...new Set([...prevBasis.missing, ...curBasis.missing])]
  if (missing.length) throw new MissingMapError(missing)

  const changed = []
  for (const p of commonPages) {
    if (!sameSources(prevBasis.byPage[p], curBasis.byPage[p])) {
      changed.push(p)
    }
  }
  const added = curPages.filter((p) => !prevPages.has(p))
  const removed = [...prevPages].filter((p) => !curPages.includes(p)).sort()
  return { changed, added, removed }
}
