const { defineConfig } = require('@vue/cli-service')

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
  }
})
