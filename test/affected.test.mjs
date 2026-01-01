import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { affectedPages, MissingMapError } from '../scripts/lib/page-sources.mjs'
import { asyncScripts } from '../scripts/lib/page-files.mjs'

const RUNTIME = 'u=function(e){return"js/"+e+"."+{150:"f3cae897"}[e]+".js"}'

function writeJs(dist, file, sources, withMap = true, extra = '') {
  fs.mkdirSync(path.dirname(path.join(dist, file)), { recursive: true })
  fs.writeFileSync(path.join(dist, file), `${extra}\n//# sourceMappingURL=${path.basename(file)}.map`)
  if (!withMap) return
  const map = {
    version: 3,
    sources: Object.keys(sources).map((k) => `webpack://t/./${k}`),
    sourcesContent: Object.values(sources),
    mappings: ''
  }
  fs.writeFileSync(path.join(dist, `${file}.map`), JSON.stringify(map))
}

function makeDist(spec, { withMap = true } = {}) {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'ferry-affected-'))
  for (const [page, cfg] of Object.entries(spec)) {
    const script = `js/${page}.js`
    fs.writeFileSync(path.join(dist, `${page}.html`), `<html><script defer src="/${script}"></script></html>`)
    writeJs(dist, script, cfg.sources, withMap, cfg.async ? RUNTIME : '')
    if (cfg.async) writeJs(dist, 'js/150.f3cae897.js', cfg.async, withMap)
  }
  return dist
}

const base = () => ({
  index: { sources: { 'src/pages/index/App.vue': 'a', 'src/lib/format.js': 'f' }, async: { 'src/components/NoticeBar.vue': 'n' } },
  tide: { sources: { 'src/pages/tide/App.vue': 't', 'src/lib/format.js': 'f' }, async: { 'src/components/NoticeBar.vue': 'n' } },
  pier: { sources: { 'src/pages/pier/App.vue': 'p' } }
})

test('asyncScripts 从运行时代码里读出按需 chunk 文件名', () => {
  assert.deepEqual(asyncScripts(RUNTIME), ['js/150.f3cae897.js'])
  assert.deepEqual(asyncScripts('var a=1'), [])
})

test('asyncScripts 只有一个按需 chunk 时，从加载调用里取 id', () => {
  const one = 'r.u=function(e){return"js/"+e+".bb2d18df.js"};r.e(882).then(r.bind(r,5))'
  assert.deepEqual(asyncScripts(one), ['js/882.bb2d18df.js'])
})

test('两次发布内容相同时没有受影响页面', () => {
  const r = affectedPages(makeDist(base()), makeDist(base()))
  assert.deepEqual(r, { changed: [], added: [], removed: [] })
})

test('只改一个页面自己的源文件时只列这个页面', () => {
  const next = base()
  next.pier.sources['src/pages/pier/App.vue'] = 'p2'
  assert.deepEqual(affectedPages(makeDist(base()), makeDist(next)).changed, ['pier.html'])
})

test('按需组件变了时，用到它的两个页面都受影响', () => {
  const next = base()
  next.index.async = { 'src/components/NoticeBar.vue': 'n2' }
  next.tide.async = { 'src/components/NoticeBar.vue': 'n2' }
  assert.deepEqual(affectedPages(makeDist(base()), makeDist(next)).changed, ['index.html', 'tide.html'])
})

test('上一次发布缺映射时抛出 MissingMapError 并列出文件', () => {
  const prev = makeDist(base(), { withMap: false })
  assert.throws(() => affectedPages(prev, makeDist(base())), (e) => e instanceof MissingMapError && e.files.includes('js/index.js'))
})
