<script setup>
import { ref } from "vue";
import BackgroundField from "./BackgroundField.vue";
const props = defineProps({ slides: Array, active: Object, dragging: Boolean, flexibleSize: Boolean });
const emit = defineEmits(["select", "action", "transfer", "hover-target", "notify", "flexible-size"]);
const target = ref(null);
function changeFlexibleSize(event) {
  const enabled = event.target.checked;
  event.target.checked = props.flexibleSize;
  emit("flexible-size", enabled);
}
function hover(event, id) {
  if (!props.dragging) return;
  event.preventDefault();
  target.value = id;
  emit("hover-target");
}
function accept(event, id) {
  target.value = null;
  if (!props.dragging) return;
  event.preventDefault();
  emit("transfer", id);
}
</script>
<template>
  <section class="slide-tools" aria-label="Управление слайдами">
    <div class="slide-tools-head">
      <strong>Слайды</strong
      ><button @click="$emit('action', 'add')">＋ Слайд</button>
    </div>
    <div class="slide-picker" aria-label="Выбрать слайд">
      <button
        v-for="(slide, i) in slides"
        :key="slide.id"
        :data-slide-id="slide.id"
        :aria-pressed="active.id === slide.id"
        :class="{ 'drop-active': dragging && target === slide.id }"
        @click="$emit('select', slide.id)"
        @dragover.stop="hover($event, slide.id)"
        @dragleave="target = null"
        @drop.stop="accept($event, slide.id)"
      >
        {{ i + 1 }} · {{ slide.title || "Без названия" }}
      </button>
    </div>
    <label class="field"
      ><span class="field-label">Название слайда</span>
      <input
        type="text"
        v-model="active.title"
        @blur="active.title = active.title.trim() || 'Без названия'"
      />
    </label>
    <label class="checkline">
      <input type="checkbox" :checked="flexibleSize" @change="changeFlexibleSize" />
      Гибкая высота
    </label>
    <p class="help">{{ flexibleSize ? "Полотно растёт по мере размещения модулей." : "Полотно фиксировано в формате 16:9." }}</p>
    <BackgroundField
      :key="active.id"
      label="Фон слайда"
      v-model="active.background"
      @notify="$emit('notify', $event)"
    />
    <div class="slide-commands">
      <button
        :disabled="active === slides[0]"
        @click="$emit('action', 'earlier')"
      >
        ← Раньше
      </button>
      <button
        :disabled="active === slides.at(-1)"
        @click="$emit('action', 'later')"
      >
        Позже →
      </button>
      <button @click="$emit('action', 'copy')">Дублировать слайд</button>
      <button class="danger" @click="$emit('action', 'delete')">
        Удалить слайд
      </button>
    </div>
  </section>
</template>
