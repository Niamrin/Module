<script setup>
import { computed, inject, ref, shallowRef } from "vue";
import { types } from "../model.js";
import { gridStep, normalizePlacement, placementFits, placementStyle } from "../slide-layout.js";
import { normalizePageSize, pageSizeStyle } from "../page-size.js";
import { pageLayout, pagePositionStyle } from "../page-layers.js";
import ModuleView from "./ModuleView.vue";
import ModuleEditor from "./ModuleEditor.vue";
import ModuleIcon from "./ModuleIcon.vue";
import BlockActions from "./BlockActions.vue";
const props = defineProps({
  blocks: Array, nested: Boolean, composition: Object, pageSizing: Boolean, pageComposition: Object,
});
const {
  activeSlide,
  transferSlide,
  selected,
  pick,
  editPath,
  drag,
  over,
  add,
  notify,
  dragStart,
  dragEnd,
  dragOver,
  drop,
  setPlacement,
  setPageSize,
} = inject("courseCanvas");
const grid = ref(null);
const gesture = shallowRef(null);
const draft = shallowRef(null);
function startGesture(event, block, resize) {
  if (!event.isPrimary || event.button !== 0 || gesture.value) return;
  pick(block.id);
  event.preventDefault();
  event.currentTarget.setPointerCapture(event.pointerId);
  const page = props.pageSizing;
  const origin = page
    ? normalizePageSize(block.pageSize)
    : props.composition.positions.get(block.id);
  if (page && !origin.height)
    origin.height = event.currentTarget.closest(".block").querySelector(":scope > .block-content").offsetHeight;
  gesture.value = {
    id: block.id,
    pointer: event.pointerId,
    origin,
    x: event.clientX,
    y: event.clientY,
    step: page ? null : gridStep(grid.value),
    page,
    widthFactor: page && !matchMedia("(max-width: 600px)").matches
      ? 200 / grid.value.clientWidth
      : 0,
    resize,
  };
}
function updateGesture(event) {
  const current = gesture.value;
  if (!current || event.pointerId !== current.pointer) return;
  if (current.page) {
    draft.value = normalizePageSize({
      width: current.origin.width + (event.clientX - current.x) * current.widthFactor,
      height: Math.max(80, current.origin.height + event.clientY - current.y),
    });
    return;
  }
  const dx = Math.round((event.clientX - current.x) / current.step.x);
  const dy = Math.round((event.clientY - current.y) / current.step.y);
  const { origin, resize, id } = current;
  const { positions, rowLimit } = props.composition;
  const box = normalizePlacement(resize ? {
    ...origin,
    width: Math.min(12 - origin.x, origin.width + dx),
    height: Math.min(rowLimit - origin.y, origin.height + dy),
  } : {
    ...origin, x: origin.x + dx, y: Math.min(rowLimit - origin.height, origin.y + dy),
  });
  if (box && placementFits({ ...box, allowOverlap: origin.allowOverlap }, positions, id, rowLimit, true))
    draft.value = box;
}
function stopGesture(event, commit = false) {
  const current = gesture.value;
  if (current?.pointer !== event.pointerId) return;
  const box = draft.value;
  draft.value = null;
  gesture.value = null;
  if (!commit) return;
  const slide = !current.resize &&
    document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-slide-id]");
  if (slide && slide.dataset.slideId !== activeSlide.value.id) {
    transferSlide(slide.dataset.slideId, current.id);
  } else if (box) {
    if (current.page) setPageSize(current.id, box);
    else setPlacement(current.id, box);
  }
}
function blockStyle(block) {
  const box = gesture.value?.id === block.id ? draft.value : null;
  if (!props.pageSizing)
    return placementStyle(box || props.composition?.positions.get(block.id), props.composition?.layers.get(block.id));
  const position = pageStyles.value?.positions.get(block.id);
  return {
    ...pageSizeStyle(pageBox(block)),
    ...pagePositionStyle(position),
    zIndex: pageStyles.value?.overlapping && position && editPath.value.includes(block.id)
      ? props.blocks.length + 2 : position?.layer,
  };
}
function pageBox(block) {
  const preview = gesture.value?.id === block.id ? draft.value : null;
  return preview || block.pageSize;
}
const ghostKey = Symbol();
const rows = computed(() => {
  const rows = props.blocks.map((block, index) => ({ key: block.id, block, index }));
  if (drag.value?.type && over.value?.list === props.blocks) {
    rows.splice(over.value.at, 0, { key: ghostKey });
  }
  return rows;
});
const ghostSource = computed(() => props.pageSizing && over.value?.list === props.blocks && drag.value?.kind === "move"
  ? props.blocks.find(block => block.id === drag.value.value) : null);
const pageStyles = computed(() => {
  if (!props.pageSizing) return null;
  const moving = ghostSource.value;
  const resizing = gesture.value?.page && draft.value;
  if (over.value?.list !== props.blocks && !resizing) return props.pageComposition;
  const preview = [];
  for (const { block } of rows.value) {
    if (!block) preview.push(moving || { id: ghostKey });
    else if (block !== moving) preview.push(resizing && block.id === gesture.value.id
      ? { ...block, pageSize: draft.value } : block);
  }
  return pageLayout(preview, 1, Boolean(props.pageComposition));
});
const ghostStyle = computed(() => pagePositionStyle(
  pageStyles.value?.positions.get(ghostSource.value?.id ?? ghostKey),
) || placementStyle(over.value?.placement));
</script>
<template>
  <div
    ref="grid"
    class="block-canvas"
    :class="{ 'composition-grid': composition, 'composing': gesture, 'page-layout-grid': pageStyles }"
    :style="composition ? { '--slide-rows': composition.rows } : undefined"
    @pointermove="updateGesture"
    @pointerup="stopGesture($event, true)"
    @pointercancel="stopGesture($event)"
    @lostpointercapture="stopGesture($event)"
    @dragover.stop="dragOver($event, blocks, $event.currentTarget)"
    @drop.stop="drop($event, blocks, $event.currentTarget)"
  >
    <template v-for="{ key, block: b, index: i } in rows" :key="key">
      <div v-if="!b" class="block-ghost" :style="ghostStyle" aria-hidden="true">
        <div class="block-bar">
          <ModuleIcon :type="drag.type" />
          {{ types[drag.type][0] }}
        </div>
        <div class="block-content"><span></span><span></span></div>
      </div>
      <article
        v-else
        :id="'block-' + b.id"
        class="block"
        :data-page-overlay="pageStyles?.positions.get(b.id)?.layer ? 'true' : null"
        :style="blockStyle(b)"
        @click.stop="pick(b.id)"
        :class="{
          selected: selected === b.id,
          editing: editPath.includes(b.id) && selected === b.id,
          'hidden-block': b.hidden,
          'page-module': pageSizing,
          'page-module-fixed': pageSizing && pageBox(b)?.height,
          'page-moving-source': pageStyles && ghostSource?.id === b.id,
        }"
      >
        <div class="block-bar">
          <button
            v-if="composition"
            class="slide-move-handle"
            type="button"
            title="Перетащить модуль по слайду"
            aria-label="Перетащить модуль по слайду"
            @pointerdown="startGesture($event, b, false)"
            @click.stop="pick(b.id)"
          >⠿</button>
          <span
            v-else-if="selected === b.id"
            class="handle"
            draggable="true"
            title="Перетащить модуль"
            @dragstart="dragStart($event, 'move', b.id)"
            @dragend="dragEnd"
            >⠿</span
          >
          <button
            class="card-name"
            type="button"
            :aria-pressed="selected === b.id"
            @click.stop="pick(b.id)"
          >
            <span class="card-index">{{ String(i + 1).padStart(2, "0") }}</span>
            {{ types[b.type][0] }}{{ b.hidden ? " · скрыт" : "" }}
          </button>
          <BlockActions v-if="!composition && !pageComposition?.overlapping && selected === b.id" :block="b" :index="i" :count="blocks.length" />
        </div>
        <div class="block-content">
          <ModuleEditor
            v-if="!composition && editPath.includes(b.id)"
            :block="b"
            @notify="notify"
          />
          <ModuleView v-else :block="b" :interactive="false" />
        </div>
        <button
          v-if="(composition || pageSizing) && selected === b.id"
          class="module-resize-handle"
          type="button"
          title="Изменить ширину и высоту"
          aria-label="Изменить ширину и высоту"
          @pointerdown="startGesture($event, b, true)"
          @click.stop
        >◢</button>
      </article>
    </template>
    <div
      v-if="!rows.length"
      class="empty"
    >
      Перетащите модуль из палитры сюда.
    </div>
    <label v-if="nested" class="field">
      <span class="field-label">Добавить модуль</span>
      <select
        class="builder-select"
        aria-label="Добавить вложенный модуль"
        value=""
        @change="
          add($event.target.value, blocks);
          $event.target.value = '';
        "
      >
        <option value="" disabled>Выберите тип</option>
        <option v-for="(type, key) in types" :key="key" :value="key">
          {{ type[0] }}
        </option>
      </select>
    </label>
  </div>
</template>
