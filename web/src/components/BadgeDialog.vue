<script setup>
import { badgeSrc } from '../format.js';

defineProps({
  badges: { type: Array, required: true },
  xp: { type: Number, default: 0 },
  next: { type: Object, default: null },
});
const emit = defineEmits(['close']);
</script>

<template>
  <div class="dialog-mask" @click.self="emit('close')">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="badge-row" :class="{ many: badges.length > 3 }">
        <img v-for="badge in badges" :key="badge.slug" class="badge-img" :src="badgeSrc(badge.slug)" :alt="badge.badge" />
      </div>
      <h2>恭喜通关！</h2>
      <p>
        你拿到了徽章
        <template v-for="(badge, i) in badges" :key="badge.slug"><template v-if="i">、</template>「<b>{{ badge.badge }}</b>」</template>
      </p>
      <p v-if="xp" class="muted small">这次一共拿到 {{ xp }} 经验</p>
      <p v-if="!next">所有关卡都被你打通了，恭喜毕业！</p>
      <div style="display: flex; gap: 10px; justify-content: center; margin-top: 18px">
        <button class="btn btn-plain" type="button" @click="emit('close')">好的</button>
        <router-link v-if="next" class="btn" :to="`/${next.slug}`" @click="emit('close')">{{ next.status && next.status !== 'open' ? `第 ${next.level} 关即将开放` : `前往第 ${next.level} 关` }}</router-link>
      </div>
    </div>
  </div>
</template>
