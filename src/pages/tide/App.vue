<template>
  <main class="board">
    <h1>潮汐提醒</h1>
    <p class="date">{{ today }}</p>
    <p v-if="next" class="next">
      下一次{{ next.type === 'high' ? '高潮' : '低潮' }}：{{ next.time }}，{{ next.height.toFixed(1) }} 米
    </p>
    <TideTable :events="events" :shallow="shallow" />
    <NoticeBar v-if="notices.length" :notices="notices" />
  </main>
</template>

<script>
import { defineAsyncComponent } from 'vue'
import TideTable from '../../components/TideTable.vue'
import { TIDES } from '../../data/tide.js'
import { NOTICES } from '../../data/notices.js'
import { activeNotices } from '../../lib/schedule.js'
import { eventsFor, nextEvent, shallowLows } from '../../lib/tide.js'
import { localDateStr, nowMinutes } from '../../lib/format.js'

const NoticeBar = defineAsyncComponent(() => import('../../components/NoticeBar.vue'))

export default {
  name: 'TideApp',
  components: { TideTable, NoticeBar },
  data() {
    const now = new Date()
    const today = localDateStr(now)
    const events = eventsFor(TIDES, today)
    return {
      today,
      events,
      next: nextEvent(events, nowMinutes(now)),
      shallow: shallowLows(events),
      notices: activeNotices(NOTICES, today)
    }
  }
}
</script>
