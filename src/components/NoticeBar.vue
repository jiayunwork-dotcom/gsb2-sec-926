<template>
  <aside class="notices">
    <p v-for="n in notices" :key="n.id">{{ n.text }}</p>
  </aside>
</template>

<script>
// 停航公告条，当天有公告时才按需加载
export default {
  name: 'NoticeBar',
  props: { notices: { type: Array, required: true } }
}
</script>

<style scoped>
.notices {
  margin-top: 16px;
  padding: 8px 12px;
  background: #ffe9e0;
  border-left: 4px solid #d9531e;
}
.notices p {
  margin: 4px 0;
}
</style>
