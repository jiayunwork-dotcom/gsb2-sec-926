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

try {
  const { changed, added, removed } = affectedPages(from, dist)
  console.log(`受影响页面：${changed.length ? changed.join(' ') : '无'}`)
  if (added.length) console.log(`新增页面：${added.join(' ')}`)
  if (removed.length) console.log(`移除页面：${removed.join(' ')}`)
} catch (e) {
  if (!(e instanceof MissingMapError)) throw e
  console.error(e.message)
  process.exit(2)
}
