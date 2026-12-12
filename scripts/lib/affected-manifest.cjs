'use strict'

// 构建期辅助插件：
// 1. AffectedManifestPlugin：关闭 source map 后，把每个产物 JS 包实际包含的
//    真实源文件（src/ 与 node_modules/ 下的文件）及其内容 sha1 写进 dist 里的
//    affected-manifest.json。npm run affected 用它作为“无 .map 的发布 dist”的
//    页面变更依据；清单只含路径和哈希，不含任何源码原文。
// 2. RelocateBundleReportPlugin：Vue CLI 的 --report 会在配置解析之后才把
//    BundleAnalyzerPlugin 塞进 plugins，chainWebpack 够不到它；这里在 webpack
//    真正 apply 全部插件时改写它的报告输出路径，把 report.html 移出 dist。

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const webpack = require('webpack')

const MANIFEST_FILENAME = 'affected-manifest.json'

function sha1File(absPath) {
  return crypto.createHash('sha1').update(fs.readFileSync(absPath)).digest('hex')
}

// 收集一个 webpack 模块背后的真实文件。ConcatenatedModule 会把多个模块合并，
// 需要递归进它的 modules；webpack 运行时模块没有 resource，直接跳过。
function collectModuleFiles(module, acc) {
  if (!module) return
  const inner = Array.isArray(module.modules)
    ? module.modules
    : Array.isArray(module._modules)
      ? module._modules
      : null
  if (inner && inner.length > 0) {
    for (const child of inner) collectModuleFiles(child, acc)
    return
  }
  if (typeof module.resource !== 'string' || module.resource === '') return
  // vue-loader 等会产生 App.vue?vue&type=... 这类带 query 的虚拟模块，
  // 去掉 query 后对应的仍是磁盘上的原始 .vue 文件。
  const file = module.resource.split('?')[0].split('#')[0]
  if (file) acc.add(file)
}

class AffectedManifestPlugin {
  constructor(options = {}) {
    this.filename = options.filename || MANIFEST_FILENAME
  }

  apply(compiler) {
    const context = compiler.context
    compiler.hooks.thisCompilation.tap('AffectedManifestPlugin', (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: 'AffectedManifestPlugin',
          stage: compilation.constructor.PROCESS_ASSETS_STAGE_REPORT
        },
        () => {
          // asset 文件名（如 js/index.abc123.js） -> { 项目相对源路径: sha1 }
          const files = {}

          for (const chunk of compilation.chunks) {
            const jsAssets = [...chunk.files].filter(
              (name) => typeof name === 'string' && name.endsWith('.js')
            )
            if (jsAssets.length === 0) continue

            const absFiles = new Set()
            const chunkModules = compilation.chunkGraph.getChunkModules(chunk)
            for (const mod of chunkModules) {
              collectModuleFiles(mod, absFiles)
            }

            const sources = {}
            for (const abs of absFiles) {
              if (!path.isAbsolute(abs)) continue
              const rel = path.relative(context, abs)
              if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) continue
              let stat
              try {
                stat = fs.statSync(abs)
              } catch {
                continue
              }
              if (!stat.isFile()) continue
              const key = rel.split(path.sep).join('/')
              sources[key] = sha1File(abs)
            }

            for (const assetName of jsAssets) {
              files[assetName] = { ...(files[assetName] || {}), ...sources }
            }
          }

          const manifest = {
            version: 1,
            kind: 'ferry-affected-manifest',
            files
          }
          compilation.emitAsset(
            this.filename,
            new webpack.sources.RawSource(JSON.stringify(manifest, null, 2))
          )
        }
      )
    })
  }
}

// 找到 Vue CLI 因 --report 而加入的 BundleAnalyzerPlugin 实例，把静态报告
// （以及可选的 stats json）写到 dist 之外的绝对路径。
class RelocateBundleReportPlugin {
  constructor(options = {}) {
    this.reportFilename = options.reportFilename || null
    this.statsFilename = options.statsFilename || null
  }

  apply(compiler) {
    const plugins = compiler.options.plugins || []
    for (const plugin of plugins) {
      if (!plugin || !plugin.opts) continue
      if (plugin.constructor && plugin.constructor.name === 'BundleAnalyzerPlugin') {
        if (this.reportFilename) plugin.opts.reportFilename = this.reportFilename
        if (this.statsFilename) plugin.opts.statsFilename = this.statsFilename
      }
    }
  }
}

module.exports = {
  MANIFEST_FILENAME,
  AffectedManifestPlugin,
  RelocateBundleReportPlugin
}
