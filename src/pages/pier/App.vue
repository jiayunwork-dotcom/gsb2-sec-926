<template>
  <main class="board">
    <h1>码头须知</h1>
    <ol class="rules">
      <li v-for="r in rules" :key="r">{{ r }}</li>
    </ol>
  </main>
</template>

<script>
import { PIER_RULES } from '../../data/pier.js'

// 码头须知是固定条文，不依赖船期和潮汐数据
export default {
  name: 'PierApp',
  data() {
    return { rules: PIER_RULES }
  }
}
</script>

<style scoped>
.rules li {
  margin: 8px 0;
}
</style>
