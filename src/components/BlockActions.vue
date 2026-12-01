<script setup>
import { inject, ref } from "vue";
import { types } from "../model.js";

defineProps({ block: Object, index: Number, count: Number, composition: Boolean });
const {
  activeSlide, course, editPath, action, transferSlide, finishEdit, select, editSlideBlock,
} = inject("courseCanvas");
const menuOpen = ref(false);
function runAction(id, command) {
  menuOpen.value = false;
  action(id, command);
}
</script>

<template>
  <div class="actions card-actions">
    <strong v-if="composition">{{ types[block.type][0] }}</strong>
    <button
      class="small edit-toggle"
      :aria-expanded="editPath.includes(block.id)"
      @click.stop="
        editPath.includes(block.id) ? finishEdit(block.id) : composition ? editSlideBlock(block.id) : select(block.id)
      "
    >
      {{ editPath.includes(block.id) ? "Готово" : "Изменить" }}
    </button>
    <button class="small ghost danger" title="Удалить" @click.stop="action(block.id, 'delete')">
      Удалить
    </button>
    <div
      class="card-more"
      @focusout="!$event.currentTarget.contains($event.relatedTarget) && (menuOpen = false)"
      @keydown.esc.stop="menuOpen = false; $event.currentTarget.querySelector('button').focus()"
    >
      <button class="small ghost" :aria-expanded="menuOpen" @click.stop="menuOpen = !menuOpen">
        Ещё ▾
      </button>
      <div v-if="menuOpen" class="card-menu" aria-label="Действия с модулем">
        <button v-if="!composition" :disabled="index === 0" @click.stop="runAction(block.id, 'up')">
          Переместить выше
        </button>
        <button v-if="!composition" :disabled="index === count - 1" @click.stop="runAction(block.id, 'down')">
          Переместить ниже
        </button>
        <button @click.stop="runAction(block.id, 'copy')">Дублировать</button>
        <button @click.stop="runAction(block.id, 'hide')">
          {{ block.hidden ? "Показать в уроке" : "Скрыть в уроке" }}
        </button>
        <label v-if="activeSlide && course.slides.length > 1">
          На другой слайд
          <select
            aria-label="Перенести модуль на слайд"
            value=""
            @click.stop
            @change.stop="menuOpen = false; transferSlide($event.target.value, block.id)"
          >
            <option value="" disabled>Выберите слайд</option>
            <option v-for="(slide, i) in course.slides" :key="slide.id" :value="slide.id" :disabled="slide.id === activeSlide.id">
              {{ i + 1 }} · {{ slide.title || "Без названия" }}
            </option>
          </select>
        </label>
      </div>
    </div>
  </div>
</template>
