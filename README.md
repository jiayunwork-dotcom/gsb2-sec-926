# 渡口船期牌

渡口候船厅和手机上看的船期牌，三个页面：今日船期（`index.html`）、潮汐提醒（`tide.html`）、码头须知（`pier.html`）。停航公告条在有公告时才按需加载。

## 命令

- `npm run serve`：本地开发。
- `npm run build`：生产构建，输出到 `dist/`，整个目录同步到站点根目录。
  生产构建不生成 `.map`，JS 中也不带 `sourceMappingURL`，`src` 源码不会随发布目录外泄；
  同时会在 `dist/affected-manifest.json` 记录每个脚本包含的源文件路径与内容哈希，供
  `npm run affected` 在没有 `.map` 的新发布 `dist` 上做页面级变更判断。
- `npm run analyze`：带体积报告的构建，用来看各页面的包由什么组成；报告输出到
  `reports/report.html`（`dist` 之外，不会被同步到站点），`dist` 内同样没有 `.map`。
- `npm run affected -- --from <上一次发布的 dist>`：对比上一次发布和当前 `dist`，列出内容真正变了的页面，发布后只刷新这些页面的 CDN 缓存。
  `--from` 既支持旧版带 `.map` 的发布目录，也支持新版带 `affected-manifest.json` 的目录；
  目录被单独拷到别处也能工作。若某个页面脚本在 `--from` 中拿不到来源依据，命令会以非零
  状态退出，并一次性列出所有缺依据的脚本。
- `npm test`：单元测试。

## 目录

- `src/pages/<页面>/`：各页面入口。
- `src/components/`：页面组件，`NoticeBar.vue` 按需加载。
- `src/lib/`：船期、潮汐和时间的纯函数。
- `src/data/`：班次表、潮汐表和停航公告。
- `scripts/`：发布后用的检查脚本。
