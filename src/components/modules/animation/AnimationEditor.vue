<script setup>
import Field from "../../Field.vue";
import MediaField from "../../MediaField.vue";

defineProps({ data: Object });
defineEmits(["notify"]);
</script>

<template>
  <MediaField kind="animation" v-model="data.src" @notify="$emit('notify', $event)" />
  <label v-if="data.src && !data.src.startsWith('data:')" class="field">
    <span class="field-label">Формат по ссылке</span>
    <select class="builder-select" v-model="data.format">
      <option value="auto">Определить автоматически</option>
      <option value="gif">GIF</option>
      <option value="video">Ролик (MP4 или WebM)</option>
    </select>
  </label>
  <Field label="Описание анимации" v-model="data.alt" />
  <Field label="Подпись" v-model="data.caption" />
</template>
