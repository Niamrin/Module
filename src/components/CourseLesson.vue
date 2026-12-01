<script setup>
import { computed, nextTick, ref } from "vue";
import { backgroundStyle } from "../model.js";
import { placementStyle, slideLayout } from "../slide-layout.js";
import { pageSizeStyle } from "../page-size.js";
import { pageLayout, pagePositionStyle } from "../page-layers.js";
import ModuleView from "./ModuleView.vue";
const props = defineProps({ course: Object, student: Boolean });
const index = ref(0);
const furthest = ref(0);
const finished = ref(false);
const heading = ref(null);
const pageBlocks = computed(() => props.course.blocks.filter((b) => !b.hidden));
const slides = computed(() => {
  const sections =
    props.course.slides?.map((slide) => ({ ...slide, blocks: [] })) || [];
  if (!sections.length)
    sections.push({ id: "first", title: "Начало курса", blocks: [] });
  const byId = new Map(sections.map((slide) => [slide.id, slide]));
  for (const block of props.course.blocks)
    (byId.get(block.slideId) || sections[0]).blocks.push(block);
  return sections.map((slide) => {
    const layout = slideLayout(slide.blocks, slide);
    const blocks = slide.blocks.filter((block) => !block.hidden);
    if (props.course.format === "presentation") {
      blocks.sort((first, second) => {
        const a = layout.positions.get(first.id);
        const b = layout.positions.get(second.id);
        return a.y - b.y || a.x - b.x;
      });
    }
    return { ...slide, layout, blocks };
  });
});
const readingOrder = computed(() =>
  props.course.slides?.length
    ? slides.value.flatMap((slide) => slide.blocks)
    : pageBlocks.value,
);
const courseBackground = computed(() =>
  props.course.format === "presentation" ? null : backgroundStyle(props.course.background),
);
const pageComposition = computed(() =>
  props.course.format === "presentation" ? null : pageLayout(readingOrder.value, 2),
);
const slideBackground = computed(() =>
  backgroundStyle(slides.value[index.value]?.background) ||
  backgroundStyle(props.course.presentationBackground),
);
async function go(to) {
  finished.value = to === slides.value.length;
  index.value = Math.min(to, slides.value.length - 1);
  furthest.value = Math.max(index.value, furthest.value);
  await nextTick();
  heading.value?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
</script>
<template>
  <div
    class="lesson-surface"
    :class="{ 'custom-background': courseBackground, 'student-surface': student }"
    :style="courseBackground"
  >
    <main v-if="course.format === 'presentation'" class="slide-reader lesson">
      <header class="slide-header">
        <span>{{ course.title }}</span>
        <span
          >{{ student ? "" : "Предпросмотр · " }}{{ index + 1 }} из
          {{ slides.length }}</span
        >
      </header>
      <progress
        :value="index + 1"
        :max="slides.length"
        aria-label="Положение в презентации"
      ></progress>
      <h1 ref="heading" tabindex="-1">
        {{ finished ? "Просмотр завершён" : slides[index].title }}
      </h1>
      <p v-if="finished">Вы просмотрели все слайды курса «{{ course.title }}».</p>
      <div
        v-show="!finished"
        class="slide-surface composition-surface"
        :class="{
          'custom-background': slideBackground,
          'standard-slide': !slides[index].layout.flexible,
          'layered-slide': slides[index].layout.overlapping,
        }"
        :style="slideBackground"
      >
        <section
          v-for="(slide, i) in slides"
          :key="slide.id"
          v-show="i === index"
          class="composition-grid"
          :style="{ '--slide-rows': slide.layout.rows }"
          :aria-label="slide.title"
        >
          <template v-if="i <= furthest">
            <article
              v-for="b in slide.blocks" :key="b.id" class="lesson-content"
              :style="placementStyle(slide.layout.positions.get(b.id), slide.layout.layers.get(b.id))"
            >
              <ModuleView :block="b" :interactive="true" :student="student" />
            </article>
          </template>
        </section>
      </div>
      <nav class="slide-nav" aria-label="Навигация по слайдам">
        <button
          :disabled="!finished && index === 0"
          @click="go(finished ? index : index - 1)"
        >
          ← Назад
        </button>
        <button v-if="!finished" class="primary" @click="go(index + 1)">
          {{ index + 1 === slides.length ? "Завершить просмотр" : "Далее →" }}
        </button>
        <button v-else @click="go(0)">К началу</button>
      </nav>
    </main>
    <main v-else class="lesson" :class="{ 'page-layout-grid': pageComposition }">
      <div class="lesson-head">
        <div class="eyebrow">
          Учебный курс{{ student ? "" : " · Предпросмотр" }}
        </div>
        <h1>{{ course.title }}</h1>
        <p>{{ course.description }}</p>
      </div>
      <article
        v-for="b in readingOrder" :key="b.id" class="lesson-content page-module"
        :class="{ 'page-module-fixed': b.pageSize?.height }"
        :style="{ ...pageSizeStyle(b.pageSize), ...pagePositionStyle(pageComposition?.positions.get(b.id)) }"
      >
        <ModuleView :block="b" :interactive="true" :student="student" />
      </article>
    </main>
  </div>
</template>
