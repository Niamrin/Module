<script setup>
import MediaImage from "../../MediaImage.vue";
import { computed, ref, watch } from "vue";
const props = defineProps({
  blockId: String,
  student: Boolean,
  interactive: Boolean,
  data: Object,
});
const index = ref(0);
const slide = computed(() => props.data.slides[index.value]);
watch(
  () => props.data,
  () => {
    index.value = 0;
  },
  { deep: true },
);
</script>

<template>
  <figure v-if="slide" class="carousel" :class="{ 'carousel-reader': interactive }">
    <div class="media-wrap"><MediaImage :src="slide.src" :alt="slide.alt" /></div>
    <button class="icon carousel-prev" aria-label="Предыдущий слайд" :disabled="index === 0" @click="index--">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m10 3-5 5 5 5" /></svg>
    </button>
    <button class="icon carousel-next" aria-label="Следующий слайд" :disabled="index >= data.slides.length - 1" @click="index++">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" /></svg>
    </button>
    <div v-if="slide.caption" class="caption">{{ slide.caption }}</div>
    <div class="carousel-controls">
      <div class="dots">
        <button v-for="(_, i) in data.slides" :key="i" class="dot" :class="{ active: index === i }"
          :aria-current="index === i ? 'true' : undefined" :aria-label="'Слайд ' + (i + 1)" @click="index = i"></button>
      </div>
      <span class="muted">{{ index + 1 }} / {{ data.slides.length }}</span>
    </div>
  </figure>
  <div v-else class="placeholder">Добавьте слайды</div>
</template>
