import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import {
  AffectedManifestPlugin,
  RelocateBundleReportPlugin,
  MANIFEST_FILENAME
} from '../scripts/lib/affected-manifest.cjs'

const require = createRequire(import.meta.url)
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sha1File = (p) => crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex')

test('vue.config.js 关闭生产 source map，并挂接清单与报告重定位插件', () => {
  const vueConfig = require(path.join(REPO_ROOT, 'vue.config.js'))
  assert.equal(vueConfig.productionSourceMap, false)
  assert.equal(typeof vueConfig.chainWebpack, 'function')

  const oldNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    const used = []
    const fakeChain = {
      plugin(name) {
        return {
          use(Plugin, args) {
            used.push({ name, Plugin, args: args?.[0] })
            return fakeChain
          }
        }
      }
    }
    vueConfig.chainWebpack(fakeChain)

    const manifest = used.find((u) => u.Plugin === AffectedManifestPlugin)
    const relocate = used.find((u) => u.Plugin === RelocateBundleReportPlugin)
    assert.ok(manifest, '应注册 AffectedManifestPlugin')
    assert.equal(manifest.args.filename, MANIFEST_FILENAME)
    assert.ok(relocate, '应注册 RelocateBundleReportPlugin')
    assert.ok(path.isAbsolute(relocate.args.reportFilename))
    assert.equal(path.dirname(relocate.args.reportFilename), path.join(REPO_ROOT, 'reports'))
    assert.ok(!relocate.args.reportFilename.includes(`${path.sep}dist${path.sep}`))
  } finally {
    process.env.NODE_ENV = oldNodeEnv
  }
})

test('非生产环境（serve）不挂构建清单/报告插件', () => {
  const vueConfig = require(path.join(REPO_ROOT, 'vue.config.js'))
  const oldNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'development'
  try {
    const used = []
    const fakeChain = {
      plugin(name) {
        return { use(Plugin) { used.push({ name, Plugin }); return fakeChain } }
      }
    }
    vueConfig.chainWebpack(fakeChain)
    assert.deepEqual(used, [])
  } finally {
    process.env.NODE_ENV = oldNodeEnv
  }
})

test('RelocateBundleReportPlugin 改写 BundleAnalyzerPlugin 的报告路径到 dist 外', () => {
  const analyzer = {
    constructor: { name: 'BundleAnalyzerPlugin' },
    opts: { reportFilename: 'report.html', statsFilename: 'report.json' }
  }
  const other = { constructor: { name: 'OtherPlugin' }, opts: {} }
  const compiler = { options: { plugins: [analyzer, other] } }

  new RelocateBundleReportPlugin({
    reportFilename: '/workspace/reports/report.html',
    statsFilename: '/workspace/reports/report.json'
  }).apply(compiler)

  assert.equal(analyzer.opts.reportFilename, '/workspace/reports/report.html')
  assert.equal(analyzer.opts.statsFilename, '/workspace/reports/report.json')
  assert.deepEqual(other.opts, {})
})

test('RelocateBundleReportPlugin 在没有 analyzer 时安全空转（普通 build）', () => {
  const compiler = { options: { plugins: [{ constructor: { name: 'WebpackPlugin' }, opts: {} }] } }
  assert.doesNotThrow(() => {
    new RelocateBundleReportPlugin({ reportFilename: '/tmp/x/report.html' }).apply(compiler)
  })
})

function runManifestPlugin(chunks) {
  const taps = {}
  const emitted = {}
  const compiler = {
    context: REPO_ROOT,
    options: { plugins: [] },
    hooks: { thisCompilation: { tap: (_name, fn) => { compiler._compilationHandler = fn } } }
  }
  const compilation = {
    constructor: { PROCESS_ASSETS_STAGE_REPORT: 5000 },
    hooks: {
      processAssets: {
        tap(spec, fn) {
          taps[spec.name] = { spec, fn }
        }
      }
    },
    chunks,
    chunkGraph: { getChunkModules: (chunk) => chunk.modules },
    emitAsset(name, source) {
      emitted[name] = source
    }
  }
  new AffectedManifestPlugin({ filename: MANIFEST_FILENAME }).apply(compiler)
  compiler._compilationHandler(compilation)
  taps.AffectedManifestPlugin.fn()
  const raw = emitted[MANIFEST_FILENAME]
  assert.ok(raw, '应发出清单资产')
  return JSON.parse(raw.source())
}

test('AffectedManifestPlugin 按 JS 产物登记真实源文件哈希，递归合并模块并去掉 vue query', () => {
  const vueWithQuery = path.join(REPO_ROOT, 'src/components/NoticeBar.vue') + '?vue&type=script&lang=js'
  const manifest = runManifestPlugin([
    {
      files: ['js/index.test.js'],
      modules: [
        { resource: path.join(REPO_ROOT, 'src/lib/format.js') },
        { resource: vueWithQuery },
        { modules: [{ resource: path.join(REPO_ROOT, 'src/pages/index/main.js') }] },
        {} // webpack 运行时模块，没有 resource，应被跳过
      ]
    },
    {
      // 只有 CSS 产物的 chunk 不建 JS 清单桶
      files: ['css/983.test.css'],
      modules: [{ resource: path.join(REPO_ROOT, 'src/components/NoticeBar.vue') }]
    }
  ])

  assert.equal(manifest.version, 1)
  assert.deepEqual(Object.keys(manifest.files), ['js/index.test.js'])
  const bucket = manifest.files['js/index.test.js']
  assert.deepEqual(Object.keys(bucket).sort(), [
    'src/components/NoticeBar.vue',
    'src/lib/format.js',
    'src/pages/index/main.js'
  ])
  assert.equal(bucket['src/lib/format.js'], sha1File(path.join(REPO_ROOT, 'src/lib/format.js')))
  assert.equal(bucket['src/components/NoticeBar.vue'], sha1File(path.join(REPO_ROOT, 'src/components/NoticeBar.vue')))
  assert.equal(bucket['src/pages/index/main.js'], sha1File(path.join(REPO_ROOT, 'src/pages/index/main.js')))
  // 清单只含路径与哈希，不含源码原文
  assert.equal(JSON.stringify(manifest).includes('把 "HH:mm" 折成当天的第几分钟'), false)
})

test('AffectedManifestPlugin 同一 chunk 多个 JS 资产共享同一来源指纹', () => {
  const manifest = runManifestPlugin([
    {
      files: ['js/a.js', 'js/b.js'],
      modules: [{ resource: path.join(REPO_ROOT, 'src/data/pier.js') }]
    }
  ])
  assert.deepEqual(Object.keys(manifest.files).sort(), ['js/a.js', 'js/b.js'])
  assert.equal(
    manifest.files['js/a.js']['src/data/pier.js'],
    manifest.files['js/b.js']['src/data/pier.js']
  )
})
