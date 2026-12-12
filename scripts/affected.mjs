import fs from 'node:fs'
import { affectedPages, MissingMapError } from './lib/page-sources.mjs'

function arg(name) {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}

const from = arg('--from')
const dist = arg('--dist') || 'dist'

if (!from) {
  console.error('用法：npm run affected -- --from <上一次发布的 dist> [--dist dist]')
  process.exit(1)
}

for (const [label, dir] of [['--from', from], ['--dist', dist]]) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    console.error(`affected：${label} 指向的目录不存在或不是目录：${dir}`)
    process.exit(1)
  }
}

try {
  const { changed, added, removed } = affectedPages(from, dist)
  console.log(`受影响页面：${changed.length ? changed.join(' ') : '无'}`)
  if (added.length) console.log(`新增页面：${added.join(' ')}`)
  if (removed.length) console.log(`移除页面：${removed.join(' ')}`)
} catch (e) {
  if (!(e instanceof MissingMapError)) throw e
  // 一次性把 D 中所有拿不到来源依据的脚本列全，绝不只报第一个。
  console.error(`affected：无法从 ${from} 取得以下脚本的来源依据，不能判定页面是否变化：`)
  for (const f of e.files) console.error(`  - ${f}`)
  console.error('旧发布 dist 应保留每个脚本的 .map；新发布 dist 应包含构建生成的 affected-manifest.json。')
  process.exit(2)
}
