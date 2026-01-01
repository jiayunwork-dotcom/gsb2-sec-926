<template>
  <table class="tides">
    <tbody>
      <tr v-for="e in events" :key="e.time" :class="{ shallow: isShallow(e) }">
        <td>{{ e.time }}</td>
        <td>{{ e.type === 'high' ? '高潮' : '低潮' }}</td>
        <td>{{ e.height.toFixed(1) }} 米</td>
      </tr>
    </tbody>
  </table>
</template>

<script>
export default {
  name: 'TideTable',
  props: {
    events: { type: Array, required: true },
    shallow: { type: Array, default: () => [] }
  },
  methods: {
    isShallow(e) {
      return this.shallow.some((s) => s.time === e.time)
    }
  }
}
</script>

<style scoped>
.tides {
  width: 100%;
  border-collapse: collapse;
}
.tides td {
  padding: 8px 4px;
  border-bottom: 1px solid #d8e1e8;
}
.shallow {
  background: #fff4d6;
}
</style>
