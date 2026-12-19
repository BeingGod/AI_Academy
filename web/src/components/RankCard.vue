<script setup>
import { computed } from 'vue';

const props = defineProps({ game: { type: Object, required: true } });
const percent = computed(() => {
  const { xp, floor, next } = props.game.rank;
  if (next === null) return 100;
  return Math.min(100, ((xp - floor) / (next - floor)) * 100);
});
</script>

<template>
  <div>
    <div style="display: flex; align-items: baseline; gap: 10px">
      <span class="lv">Lv{{ game.rank.lv }}</span>
      <span>{{ game.title }}</span>
    </div>
    <div class="xp-bar" style="margin: 10px 0 6px"><div :style="{ width: `${percent}%` }"></div></div>
    <div class="small" style="opacity: 0.9">
      经验 {{ game.rank.xp }}<template v-if="game.rank.next !== null"> / {{ game.rank.next }}（再攒 {{ game.rank.next - game.rank.xp }} 经验就升到 Lv{{ game.rank.lv + 1 }}）</template
      ><template v-else>（已经满级啦）</template> · 徽章 {{ game.badges.length }} 枚
    </div>
  </div>
</template>
