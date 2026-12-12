import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { affectedPages, MissingMapError } from '../scripts/lib/page-sources.mjs'
import { asyncScripts } from '../scripts/lib/page-files.mjs'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex')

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

// ---- 无 .map 的新发布 dist：依据来自构建清单 affected-manifest.json ----

function writeManifestJs(dist, file, runtime = '') {
  fs.mkdirSync(path.dirname(path.join(dist, file)), { recursive: true })
  fs.writeFileSync(path.join(dist, file), `${runtime}\n`)
}

// 按 scripts/lib/affected-manifest.cjs 的清单格式构造一个“改动后发布”的 dist：
// 没有任何 .map，每个脚本在清单里登记 源路径 -> 源码内容 sha1。
function makeManifestDist(spec) {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'ferry-manifest-'))
  const files = {}
  for (const [page, cfg] of Object.entries(spec)) {
    const script = `js/${page}.js`
    fs.writeFileSync(path.join(dist, `${page}.html`), `<html><script defer src="/${script}"></script></html>`)
    writeManifestJs(dist, script, cfg.async ? RUNTIME : '')
    files[script] = Object.fromEntries(
      Object.entries(cfg.sources).map(([k, v]) => [k, sha1(v)])
    )
    if (cfg.async) {
      const asyncFile = 'js/150.f3cae897.js'
      writeManifestJs(dist, asyncFile)
      files[asyncFile] = Object.fromEntries(
        Object.entries(cfg.async).map(([k, v]) => [k, sha1(v)])
      )
    }
  }
  fs.writeFileSync(path.join(dist, 'affected-manifest.json'), JSON.stringify({ version: 1, files }))
  return dist
}

test('清单 dist 两次发布内容相同时没有受影响页面', () => {
  const r = affectedPages(makeManifestDist(base()), makeManifestDist(base()))
  assert.deepEqual(r, { changed: [], added: [], removed: [] })
})

test('清单 dist 只改码头须知页自身源文件时只列 pier.html', () => {
  const next = base()
  next.pier.sources['src/pages/pier/App.vue'] = 'p2'
  assert.deepEqual(affectedPages(makeManifestDist(base()), makeManifestDist(next)).changed, ['pier.html'])
})

test('清单 dist 改共用 format.js 时列首页和潮汐页', () => {
  const next = base()
  next.index.sources['src/lib/format.js'] = 'f2'
  next.tide.sources['src/lib/format.js'] = 'f2'
  assert.deepEqual(
    affectedPages(makeManifestDist(base()), makeManifestDist(next)).changed,
    ['index.html', 'tide.html']
  )
})

test('清单 dist 按需公告条变了时，用到它的首页和潮汐页都受影响', () => {
  const next = base()
  next.index.async = { 'src/components/NoticeBar.vue': 'n2' }
  next.tide.async = { 'src/components/NoticeBar.vue': 'n2' }
  assert.deepEqual(
    affectedPages(makeManifestDist(base()), makeManifestDist(next)).changed,
    ['index.html', 'tide.html']
  )
})

test('旧 .map 的 D 与新清单的当前 dist 内容一致时同样列无', () => {
  assert.deepEqual(affectedPages(makeDist(base()), makeManifestDist(base())), {
    changed: [], added: [], removed: []
  })
  assert.deepEqual(affectedPages(makeManifestDist(base()), makeDist(base())), {
    changed: [], added: [], removed: []
  })
})

test('新旧两种 D 对同一处改动给出同样的页面（公告条）', () => {
  const next = base()
  next.index.async = { 'src/components/NoticeBar.vue': 'n2' }
  next.tide.async = { 'src/components/NoticeBar.vue': 'n2' }
  const expected = ['index.html', 'tide.html']
  assert.deepEqual(affectedPages(makeDist(base()), makeManifestDist(next)).changed, expected)
  assert.deepEqual(affectedPages(makeManifestDist(base()), makeDist(next)).changed, expected)
  assert.deepEqual(affectedPages(makeManifestDist(base()), makeManifestDist(next)).changed, expected)
})

test('D 同时缺多个页面脚本依据时一次性列出全部脚本而不是第一个', () => {
  const broken = makeDist(base(), { withMap: false })
  const good = makeDist(base())
  assert.throws(
    () => affectedPages(broken, good),
    (e) => {
      assert.ok(e instanceof MissingMapError)
      assert.deepEqual([...e.files].sort(), [
        'js/150.f3cae897.js',
        'js/index.js',
        'js/pier.js',
        'js/tide.js'
      ].sort())
      return true
    }
  )
})

test('清单里缺少某个脚本记录时把该脚本计入 MissingMapError', () => {
  const dist = makeManifestDist(base())
  const manifestPath = path.join(dist, 'affected-manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  delete manifest.files['js/pier.js']
  fs.writeFileSync(manifestPath, JSON.stringify(manifest))
  assert.throws(
    () => affectedPages(dist, makeManifestDist(base())),
    (e) => e instanceof MissingMapError && e.files.includes('js/pier.js')
  )
})

function runCli(args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, 'scripts', 'affected.mjs'), ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8'
  })
}

test('命令行：缺依据时退出码非零并在 stderr 列全所有缺失脚本', () => {
  const broken = makeDist(base(), { withMap: false })
  const good = makeDist(base())
  const r = runCli(['--from', broken, '--dist', good])
  assert.notEqual(r.status, 0)
  for (const f of ['js/index.js', 'js/tide.js', 'js/pier.js', 'js/150.f3cae897.js']) {
    assert.ok(r.stderr.includes(f), `stderr 应列出 ${f}，实际：${r.stderr}`)
  }
  assert.match(r.stderr, /来源依据/)
})

test('命令行：清单 dist 无变化时退出 0 并输出“无”', () => {
  const a = makeManifestDist(base())
  const b = makeManifestDist(base())
  const r = runCli(['--from', a, '--dist', b])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /受影响页面：无/)
})

test('命令行：清单 dist 改公告条时输出首页和潮汐页', () => {
  const next = base()
  next.index.async = { 'src/components/NoticeBar.vue': 'n2' }
  next.tide.async = { 'src/components/NoticeBar.vue': 'n2' }
  const r = runCli(['--from', makeManifestDist(base()), '--dist', makeManifestDist(next)])
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /受影响页面：index\.html tide\.html/)
})

test('命令行：--from 目录不存在时非零退出', () => {
  const r = runCli(['--from', path.join(os.tmpdir(), 'ferry-no-such-dist-' + Date.now())])
  assert.notEqual(r.status, 0)
  assert.match(r.stderr, /不存在/)
})
