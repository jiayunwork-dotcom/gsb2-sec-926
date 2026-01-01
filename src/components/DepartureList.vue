<template>
  <ul class="departures">
    <li v-for="s in items" :key="s.id">
      <span class="time">{{ s.depart }}</span>
      <span class="route">{{ routeName(s.route) }}</span>
    </li>
    <li v-if="!items.length" class="empty">今天已无班次</li>
  </ul>
</template>

<script>
import { ROUTE_NAMES } from '../data/schedule.js'

export default {
  name: 'DepartureList',
  props: { items: { type: Array, required: true } },
  methods: {
    routeName(route) {
      return ROUTE_NAMES[route]
    }
  }
}
</script>

<style scoped>
.departures {
  list-style: none;
  padding: 0;
}
.departures li {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #d8e1e8;
}
.time {
  font-weight: 600;
}
.empty {
  color: #5b6b78;
}
</style>
