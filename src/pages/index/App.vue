<template>
  <main class="board">
    <h1>今日船期</h1>
    <p class="date">{{ today }}</p>
    <DepartureList :items="items" />
    <NoticeBar v-if="notices.length" :notices="notices" />
  </main>
</template>

<script>
import { defineAsyncComponent } from 'vue'
import DepartureList from '../../components/DepartureList.vue'
import { SCHEDULE } from '../../data/schedule.js'
import { NOTICES } from '../../data/notices.js'
import { activeNotices, nextDepartures, suspendedIds } from '../../lib/schedule.js'
import { localDateStr, nowMinutes } from '../../lib/format.js'

// 公告条按需加载，没有公告的日子不去取它的脚本
const NoticeBar = defineAsyncComponent(() => import('../../components/NoticeBar.vue'))

export default {
  name: 'IndexApp',
  components: { DepartureList, NoticeBar },
  data() {
    const now = new Date()
    const today = localDateStr(now)
    return {
      today,
      items: nextDepartures(SCHEDULE, nowMinutes(now), 5, suspendedIds(NOTICES, today)),
      notices: activeNotices(NOTICES, today)
    }
  }
}
</script>
