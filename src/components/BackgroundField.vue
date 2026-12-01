<script setup>
import { safeMedia } from "../model.js";
import MediaField from "./MediaField.vue";

const props = defineProps({ label: String, modelValue: Object });
const emit = defineEmits(["update:modelValue", "notify"]);
const palette = [
  { color: "#ffffff", label: "Белый" },
  { color: "#f0f2f5", label: "Светло-серый" },
  { color: "#fff1d5", label: "Песочный" },
  { color: "#eef5d5", label: "Салатовый" },
  { color: "#dcefe5", label: "Мятный" },
  { color: "#deedff", label: "Голубой" },
  { color: "#ece4fa", label: "Сиреневый" },
  { color: "#fbe3e9", label: "Розовый" },
];

function chooseColor(color) {
  emit("update:modelValue", { color, image: "" });
}

function changeImage(image) {
  emit("update:modelValue", { color: props.modelValue?.color || "", image });
}
</script>

<template>
  <details class="background-field">
    <summary>{{ label }}</summary>
    <div class="background-options">
      <div class="field-label">Цвет фона</div>
      <div class="background-palette" role="group" :aria-label="label + ' · цвета'">
        <button
          v-for="{ color, label: name } in palette"
          :key="color"
          type="button"
          :aria-label="name"
          :aria-pressed="!modelValue?.image && modelValue?.color === color"
          :title="name"
          :style="{ '--swatch': color }"
          @click="chooseColor(color)"
        ></button>
      </div>
      <MediaField
        :key="modelValue?.color"
        :model-value="modelValue?.image"
        @update:model-value="changeImage"
        @notify="$emit('notify', $event)"
      />
      <p v-if="modelValue?.image && !safeMedia(modelValue.image)" class="help">
        Укажите ссылку с http:// или https:// либо загрузите изображение.
      </p>
      <button
        v-if="modelValue?.color || modelValue?.image"
        class="small"
        type="button"
        @click="$emit('update:modelValue', undefined)"
      >
        Сбросить фон
      </button>
    </div>
  </details>
</template>
