<script setup>
import { computed } from "vue";
import Field from "./Field.vue";
import { imageRotation, types } from "../model.js";
const props = defineProps({ block: Object, placement: Object, pageSize: Object, overlayTargets: Array });
const emit = defineEmits(["settings", "placement", "page-size", "allow-overlap", "page-overlay"]);
const pageTarget = computed(() => props.overlayTargets?.some(
  ({ block }) => block.id === props.block.pageOverlay?.targetId,
) ? props.block.pageOverlay.targetId : "");
function updateOverlap(event) {
  const checked = event.target.checked;
  event.target.checked = Boolean(props.block.allowOverlap);
  emit("allow-overlap", checked);
}
function changePageTarget(event) {
  emit("page-overlay", event.target.value
    ? { targetId: event.target.value, offset: props.block.pageOverlay?.offset ?? 24 }
    : undefined);
}
function changePageOffset(event) {
  const value = event.target.valueAsNumber;
  event.target.value = props.block.pageOverlay.offset;
  if (Number.isFinite(value)) emit("page-overlay", { targetId: pageTarget.value, offset: value });
}
const dimensions = [
  { key: "x", label: "Колонка", offset: 1, min: 1, max: 12 },
  { key: "y", label: "Строка", offset: 1, min: 1, max: 10000 },
  { key: "width", label: "Ширина", offset: 0, min: 2, max: 12 },
  { key: "height", label: "Высота", offset: 0, min: 2, max: 40 },
];
function updateDimension(event, dimension) {
  const { key, offset } = dimension;
  const input = event.target;
  const value = input.valueAsNumber;
  input.value = props.placement[key] + offset;
  if (Number.isFinite(value))
    emit("placement", { ...props.placement, [key]: value - offset });
}
function updatePageDimension(event, key) {
  const input = event.target;
  const value = input.valueAsNumber;
  const previous = props.pageSize[key];
  input.value = key === "height" && !previous ? "" : previous;
  if (Number.isFinite(value) || key === "height")
    emit("page-size", { ...props.pageSize, [key]: Number.isFinite(value) ? value : 0 });
}
function rotateImage(degrees) {
  const data = props.block.data;
  data.rotation = imageRotation(imageRotation(data.rotation) + degrees);
}
</script>
<template>
  <div class="settings-bar">
    <span class="eyebrow">Настройки модуля</span
    ><button class="small ghost" @click="$emit('settings')">⚙ Курс</button>
  </div>
  <h2 class="inspector-title">{{ types[block.type][0] }}</h2>
  <label class="checkline"
    ><input type="checkbox" v-model="block.hidden" />Скрыть в учебной
    странице</label
  >
  <fieldset v-if="placement" class="placement-settings">
    <legend>Положение и размер</legend>
    <label v-for="dimension in dimensions" :key="dimension.key" class="field">
      <span class="field-label">{{ dimension.label }}</span>
      <input
        type="number" :min="dimension.min" :max="dimension.max"
        :value="placement[dimension.key] + dimension.offset"
        @change="updateDimension($event, dimension)"
      />
    </label>
  </fieldset>
  <label v-if="placement || pageSize" class="checkline">
    <input type="checkbox" :checked="Boolean(block.allowOverlap)" @change="updateOverlap" />
    Разрешить модули поверх
  </label>
  <label v-if="pageSize && (overlayTargets?.length || block.pageOverlay)" class="field">
    <span class="field-label">Наложить поверх</span>
    <select class="builder-select" :value="pageTarget" @change="changePageTarget">
      <option value="">Без наложения</option>
      <option v-for="target in overlayTargets" :key="target.block.id" :value="target.block.id">
        {{ target.label }}
      </option>
    </select>
  </label>
  <label v-if="pageTarget" class="field">
    <span class="field-label">Смещение вниз, px</span>
    <input type="number" min="0" max="300" :value="block.pageOverlay.offset" @change="changePageOffset" />
  </label>
  <fieldset v-if="pageSize" class="placement-settings">
    <legend>Размер бокса</legend>
    <label class="field">
      <span class="field-label">Ширина, %</span>
      <input type="number" min="25" max="100" :value="pageSize.width" @change="updatePageDimension($event, 'width')" />
    </label>
    <label class="field">
      <span class="field-label">Высота, px</span>
      <input type="number" min="0" max="3000" placeholder="Авто" :value="pageSize.height || ''" @change="updatePageDimension($event, 'height')" />
    </label>
  </fieldset>
  <template v-if="block.type === 'image'">
    <div class="field">
      <span class="field-label">Поворот изображения</span>
      <div class="actions">
        <button type="button" class="small" aria-label="Повернуть влево" @click="rotateImage(-90)">↶ 90°</button>
        <output aria-live="polite">{{ imageRotation(block.data.rotation) }}°</output>
        <button type="button" class="small" aria-label="Повернуть вправо" @click="rotateImage(90)">↷ 90°</button>
      </div>
    </div>
    <label v-if="placement" class="checkline">
      <input type="checkbox" v-model="block.data.fillBox" />Растянуть на весь бокс
    </label>
    <Field
      v-if="!placement || !block.data.fillBox"
      label="Ширина изображения, %"
      kind="number"
      :min="25"
      :max="100"
      v-model="block.data.width"
    />
  </template>
  <template v-if="block.type === 'quiz'"
    ><Field
      label="Число попыток (0 — без ограничений)"
      kind="number"
      :max="9999"
      v-model="block.data.attempts" />
    <Field
      label="Время в минутах (0 — без таймера)"
      kind="number"
      :max="9999"
      v-model="block.data.minutes" />
    <Field
      label="Проходной балл, %"
      kind="number"
      :max="100"
      v-model="block.data.threshold"
  /></template>
  <template v-if="block.type === 'list'"
    ><label class="checkline"
      ><input type="checkbox" v-model="block.data.ordered" />Нумерованный
      список</label
    ></template
  >
  <template v-if="block.type === 'spoiler'"
    ><label class="checkline"
      ><input type="checkbox" v-model="block.data.open" />Раскрыт по
      умолчанию</label
    ></template
  >
</template>
