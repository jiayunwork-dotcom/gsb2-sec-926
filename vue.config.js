const path = require('node:path')
const { defineConfig } = require('@vue/cli-service')
const {
  AffectedManifestPlugin,
  RelocateBundleReportPlugin
} = require('./scripts/lib/affected-manifest.cjs')

// 体积报告统一放到 dist 之外的 reports/，避免整目录同步到站点根目录时
// 把 report.html 一起发布出去。
const reportDir = path.resolve(__dirname, 'reports')

module.exports = defineConfig({
  pages: {
    index: {
      entry: 'src/pages/index/main.js',
      template: 'public/index.html',
      filename: 'index.html',
      title: '渡口船期'
    },
    tide: {
      entry: 'src/pages/tide/main.js',
      template: 'public/index.html',
      filename: 'tide.html',
      title: '潮汐提醒'
    },
    pier: {
      entry: 'src/pages/pier/main.js',
      template: 'public/index.html',
      filename: 'pier.html',
      title: '码头须知'
    }
  },
  // 生产构建不再生成 .map，也不会在 JS 末尾留下 sourceMappingURL；
  // src 源码原文因此不会随发布目录外泄。页面变更依据改由
  // AffectedManifestPlugin 写入 dist/affected-manifest.json。
  productionSourceMap: false,
  chainWebpack(config) {
    // 只在生产构建（build / analyze）时写入发布清单；serve 走开发配置。
    if (process.env.NODE_ENV === 'production') {
      config
        .plugin('affected-manifest')
        .use(AffectedManifestPlugin, [{ filename: 'affected-manifest.json' }])
      config
        .plugin('relocate-bundle-report')
        .use(RelocateBundleReportPlugin, [{
          reportFilename: path.join(reportDir, 'report.html'),
          statsFilename: path.join(reportDir, 'report.json')
        }])
    }
  }
})
