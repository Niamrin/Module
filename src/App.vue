<script>
import { ref, computed, watch, shallowRef, provide, nextTick } from "vue";
import {
  types,
  uid,
  make,
  demo,
  normalize,
  questionErrors,
  exportFile,
  backgroundStyle,
} from "./model.js";
import { handoffCourse } from "./handoff-course.js";
import CourseLesson from "./components/CourseLesson.vue";
import { renderStudentPage } from "./export-student.js";
import ModuleSettings from "./components/ModuleSettings.vue";
import SlideEditor from "./components/SlideEditor.vue";
import BlockCanvas from "./components/BlockCanvas.vue";
import { walkBlocks, childLists, visibleTree } from "./block-tree.js";
import { useCourseHistory } from "./course-history.js";
import Field from "./components/Field.vue";
import BackgroundField from "./components/BackgroundField.vue";
import ModuleIcon from "./components/ModuleIcon.vue";
import ModuleEditor from "./components/ModuleEditor.vue";
import BlockActions from "./components/BlockActions.vue";
import { normalizePageSize } from "./page-size.js";
import { normalizePageOverlay, pageLayout } from "./page-layers.js";
import {
  dropBox, gridPoint, normalizePlacement, openPlacement, placementFits, slideLayout, standardSlideRows,
} from "./slide-layout.js";
export default {
  components: { SlideEditor, ModuleSettings, CourseLesson, BlockCanvas, Field, BackgroundField, ModuleIcon, ModuleEditor, BlockActions },
  setup() {
    const exampleMode =
      new URLSearchParams(location.search).get("example") === "handoff";
    const KEY = exampleMode
        ? "course-builder-handoff-v1"
        : "course-builder-vue3-v1",
      seed = JSON.parse(document.getElementById("seed")?.textContent || "null"),
      student = !!seed?.student;
    let initial;
    try {
      initial = normalize(
        seed?.course ||
          JSON.parse(
            localStorage.getItem(KEY) ||
              (!exampleMode && localStorage.getItem("course-builder-v1")) ||
              "null",
          ) ||
          (exampleMode ? handoffCourse() : demo()),
      );
    } catch {
      initial = normalize(exampleMode ? handoffCourse() : demo());
    }
    const course = ref(initial),
      selected = ref(initial.blocks[0]?.id || null),
      mode = ref(student || exampleMode ? "preview" : "edit"),
      editing = ref(null),
      drag = ref(null),
      over = shallowRef(null),
      message = ref(""),
      saveOK = ref(true),
      importFile = ref(null),
      previewKey = ref(0);
    let timer;
    const entries = computed(
      () =>
        new Map(
          Array.from(walkBlocks(course.value.blocks), (entry) => [
            entry.block.id,
            entry,
          ]),
        ),
    );
    const current = computed(() => entries.value.get(selected.value)?.block),
      visible = computed(() => course.value.blocks.filter((b) => !b.hidden));
    const slideId = ref(null);
    const activeSlide = computed(() =>
      course.value.format === "presentation"
        ? course.value.slides.find((s) => s.id === slideId.value) ||
          course.value.slides[0]
        : null,
    );
    const canvasBlocks = computed(() =>
      activeSlide.value
        ? course.value.blocks.filter((b) => b.slideId === activeSlide.value.id)
        : course.value.blocks,
    );
    const courseBackground = computed(() => backgroundStyle(course.value.background));
    const slideBackground = computed(() =>
      backgroundStyle(activeSlide.value?.background) || backgroundStyle(course.value.presentationBackground),
    );
    const composition = computed(() =>
      activeSlide.value ? slideLayout(canvasBlocks.value, activeSlide.value) : null,
    );
    const pageComposition = computed(() => !activeSlide.value ? pageLayout(canvasBlocks.value) : null);
    function setFlexibleSize(flexible) {
      if (!flexible && composition.value.rows > standardSlideRows) {
        notify("Сначала разместите модули в пределах первых восьми рядов.");
        return;
      }
      history.describe("Размер слайда");
      activeSlide.value.flexibleSize = flexible;
    }
    const selectedPlacement = computed(() => composition.value?.positions.get(selected.value));
    const selectedPageSize = computed(() => {
      const entry = entries.value.get(selected.value);
      return !activeSlide.value && entry?.list === course.value.blocks
        ? normalizePageSize(entry.block.pageSize) : null;
    });
    function setPlacement(id, requested) {
      const currentBox = composition.value?.positions.get(id);
      if (!currentBox) return;
      const box = normalizePlacement(requested);
      if (!box || Object.keys(box).every(key => box[key] === currentBox[key])) return;
      if (box.y + box.height > composition.value.rowLimit) {
        notify("Модуль выходит за границы 16:9. Включите гибкую высоту, если нужно больше места.");
        return;
      }
      if (!placementFits({ ...box, allowOverlap: currentBox.allowOverlap }, composition.value.positions, id, Infinity, true)) {
        notify("Это место занято другим модулем.");
        return;
      }
      history.describe("Компоновка модуля · " + types[entries.value.get(id).block.type][0]);
      entries.value.get(id).block.placement = box;
    }
    const overlayTargets = computed(() => {
      if (!selectedPageSize.value) return [];
      const id = selected.value;
      if (canvasBlocks.value.some(block => block.pageOverlay?.targetId === id)) return [];
      return canvasBlocks.value
        .map((block, index) => ({ block, label: `${index + 1} · ${types[block.type][0]}` }))
        .filter(({ block }) => block.id !== id && block.allowOverlap && !block.pageOverlay);
    });
    function setOverlap(enabled) {
      const block = current.value;
      if (!block || (!selectedPageSize.value && !selectedPlacement.value)) return;
      const siblings = course.value.blocks.filter(item => item.slideId === block.slideId);
      const layout = block.slideId ? slideLayout(siblings) : null;
      const position = layout?.positions.get(block.id);
      if (!enabled && (course.value.blocks.some(item => item.pageOverlay?.targetId === block.id) ||
        (position && !placementFits({ ...position, allowOverlap: false }, layout.positions, block.id, Infinity, true)))) {
        notify("Сначала уберите модули, которые лежат поверх этого.");
        return;
      }
      history.describe("Разрешение наложения");
      block.allowOverlap = enabled;
      if (enabled && layout) {
        for (const sibling of siblings) {
          if (!sibling.placement || sibling.id === block.id)
            sibling.placement = normalizePlacement(layout.positions.get(sibling.id));
        }
      }
    }
    function setPageOverlay(value) {
      const block = current.value;
      if (!selectedPageSize.value || !block) return;
      const overlay = normalizePageOverlay(value);
      if (overlay && !overlayTargets.value.some(({ block }) => block.id === overlay.targetId)) return;
      history.describe("Наложение модуля на странице");
      block.pageOverlay = overlay;
    }
    function setPageSize(id, requested) {
      const entry = entries.value.get(id);
      if (activeSlide.value || entry?.list !== course.value.blocks) return;
      const size = normalizePageSize(requested);
      const previous = normalizePageSize(entry.block.pageSize);
      if (size.width === previous.width && size.height === previous.height) return;
      history.describe("Размер модуля · " + types[entry.block.type][0]);
      entry.block.pageSize = size;
    }
    function chooseSlide(id) {
      slideId.value = id;
      selected.value = null;
      editing.value = null;
    }
    function slideAction(action) {
      const draft = course.value,
        slides = draft.slides,
        slide = activeSlide.value;
      const at = slides.indexOf(slide);
      if (
        action === "delete" &&
        !confirm("Удалить слайд вместе со всеми его модулями?")
      )
        return;
      const labels = {
        add: "Добавление",
        copy: "Дублирование",
        earlier: "Перестановка",
        later: "Перестановка",
        delete: "Удаление",
      };
      history.describe(labels[action] + " слайда");
      if (action === "add" || action === "copy") {
        const next = {
          id: uid(),
          title: action === "copy" ? slide.title + " (копия)" : "Новый слайд",
          flexibleSize: action === "copy" && composition.value.flexible,
        };
        if (action === "copy") {
          if (slide.background) next.background = { ...slide.background };
          const copies = normalize(
            { blocks: canvasBlocks.value },
            new Set(),
            true,
          ).blocks;
          const copyIds = new Map(canvasBlocks.value.map((block, i) => [block.id, copies[i].id]));
          for (const block of copies) {
            block.slideId = next.id;
            if (block.pageOverlay) {
              const targetId = copyIds.get(block.pageOverlay.targetId);
              block.pageOverlay = targetId ? { ...block.pageOverlay, targetId } : undefined;
            }
            draft.blocks.push(block);
          }
        }
        slides.splice(at + 1, 0, next);
        chooseSlide(next.id);
      } else if (action === "delete") {
        draft.blocks = draft.blocks.filter((b) => b.slideId !== slide.id);
        slides.splice(at, 1);
        if (!slides.length) slides.push({ id: uid(), title: "Новый слайд" });
        chooseSlide(slides[Math.min(at, slides.length - 1)].id);
      } else {
        const dest = at + (action === "earlier" ? -1 : 1);
        if (dest >= 0 && dest < slides.length)
          slides.splice(dest, 0, slides.splice(at, 1)[0]);
      }
      orderBySlide();
    }
    function orderBySlide() {
      const draft = course.value;
      const order = new Map(draft.slides.map((s, i) => [s.id, i]));
      draft.blocks.sort(
        (a, b) => (order.get(a.slideId) ?? 0) - (order.get(b.slideId) ?? 0),
      );
    }
    function transferSlide(id, blockId) {
      const payload = blockId ? { kind: "move", value: blockId } : drag.value;
      if (!payload) return;
      dragEnd();
      const target = course.value.blocks.filter((block) => block.slideId === id);
      const layout = slideLayout(target, course.value.slides.find(slide => slide.id === id));
      if (payload.kind === "new") {
        const box = openPlacement(layout.positions, payload.value, undefined, false, layout.rowLimit);
        if (!box) return notifySlideFull();
        chooseSlide(id);
        add(payload.value, canvasBlocks.value, canvasBlocks.value.length, box);
        return;
      }
      const source = entries.value.get(payload.value);
      if (
        !source ||
        (source.list === course.value.blocks && source.block.slideId === id)
      )
        return;
      const box = openPlacement(
        layout.positions, source.block.type, source.block.placement, false, layout.rowLimit,
      );
      if (!box) return notifySlideFull();
      history.describe("Перенос модуля на другой слайд");
      source.list.splice(source.list.indexOf(source.block), 1);
      source.block.placement = box;
      source.block.slideId = id;
      course.value.blocks.push(source.block);
      orderBySlide();
      select(source.block.id);
    }
    function targetPosition(list, at) {
      if (!activeSlide.value || list !== canvasBlocks.value)
        return { list, at };
      const all = course.value.blocks;
      const index = list[at]
        ? all.indexOf(list[at])
        : list.length
          ? all.indexOf(list.at(-1)) + 1
          : all.length;
      return { list: all, at: index };
    }
    const historyOpen = ref(false);
    const downloadOpen = ref(false);
    const history = useCourseHistory(
      course,
      !student,
      () => mode.value === "edit",
      () => {
        if (!entries.value.has(editing.value)) editing.value = null;
        if (!entries.value.has(selected.value)) selected.value = editing.value;
        const entry = entries.value.get(selected.value);
        if (entry && activeSlide.value)
          slideId.value = (entry.parents[0] || entry.block).slideId;
        dragEnd();
      },
    );
    const groups = Object.entries(types).reduce((a, [type, [title, group]]) => {
      (a[group] ??= []).push({ type, title });
      return a;
    }, {});
    function notify(t) {
      message.value = t;
      clearTimeout(timer);
      timer = setTimeout(() => (message.value = ""), 3200);
    }
    function notifySlideFull() {
      notify("На слайде нет места для модуля. Освободите место или включите гибкую высоту.");
    }
    function save(manual = false) {
      if (student) return;
      try {
        localStorage.setItem(KEY, JSON.stringify(course.value));
        saveOK.value = true;
        if (manual) notify("Курс сохранён в этом браузере.");
      } catch {
        saveOK.value = false;
        if (manual)
          notify("Хранилище заполнено или недоступно. Скачайте JSON.");
      }
    }
    watch(course, () => save(), { deep: true });
    const inspectorOpen = ref(true);
    function pick(id) {
      if (selected.value === id) return;
      selected.value = id;
      editing.value = editPath.value.includes(id) ? id : entries.value.get(id)?.parents.at(-1)?.id || null;
    }
    async function toggleInspector() {
      inspectorOpen.value = !inspectorOpen.value;
      if (inspectorOpen.value && matchMedia("(max-width:800px)").matches) {
        await nextTick();
        document
          .getElementById("inspectorPane")
          ?.scrollIntoView({ block: "start" });
      }
    }
    async function select(id, scroll = false) {
      if (!id) inspectorOpen.value = true;
      const entry = entries.value.get(id);
      if (entry && activeSlide.value)
        slideId.value = (entry.parents[0] || entry.block).slideId;
      selected.value = id;
      editing.value = id;
      if (scroll) {
        await nextTick();
        if (id || matchMedia("(max-width:800px)").matches)
          document
            .getElementById(id ? "block-" + id : "inspectorPane")
            ?.scrollIntoView({ behavior: "smooth" });
      }
    }
    async function add(type, list = canvasBlocks.value, at = list.length, placement) {
      const layout = list === canvasBlocks.value ? composition.value : null;
      ({ list, at } = targetPosition(list, at));
      let b = make(type);
      if (layout) {
        b.placement = placement || openPlacement(layout.positions, type, undefined, false, layout.rowLimit);
        if (!b.placement) return notifySlideFull();
      }
      history.describe("Добавление модуля · " + types[type][0]);
      if (list === course.value.blocks && course.value.slides?.length)
        b.slideId =
          activeSlide.value?.id ||
          (list[at] || list[at - 1])?.slideId ||
          course.value.slides[0].id;
      list.splice(at, 0, b);
      if (activeSlide.value && list === course.value.blocks) orderBySlide();
      select(b.id);
      await nextTick();
      const card = document.getElementById("block-" + b.id);
      const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reducedMotion) {
        card?.animate(
          [
            { opacity: 0.35, transform: "translateY(8px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 230, easing: "ease-out" },
        );
      }
      card?.scrollIntoView({
        block: "nearest",
        behavior: reducedMotion ? "instant" : "smooth",
      });
    }
    function action(id, a) {
      let bs = entries.value.get(id)?.list || [],
        i = bs.findIndex((b) => b.id === id);
      if (i < 0) return;
      let b = bs[i];
      const names = {
        up: "Перемещение",
        down: "Перемещение",
        hide: "Видимость",
        copy: "Дублирование",
        delete: "Удаление",
      };
      history.describe(names[a] + " · " + types[b.type][0]);
      if (a === "up" || a === "down") {
        const siblings = bs === course.value.blocks ? canvasBlocks.value : bs;
        const neighbor = siblings[siblings.indexOf(b) + (a === "up" ? -1 : 1)];
        if (neighbor) {
          const j = bs.indexOf(neighbor);
          if (
            bs === course.value.blocks &&
            !activeSlide.value &&
            course.value.slides?.length
          )
            [b.slideId, neighbor.slideId] = [neighbor.slideId, b.slideId];
          [bs[i], bs[j]] = [neighbor, b];
        }
      }
      if (a === "hide") b.hidden = !b.hidden;
      if (a === "copy") {
        let c = normalize(
          {
            blocks: [b],
          },
          new Set(),
          true,
        ).blocks[0];
        if (b.slideId) c.slideId = b.slideId;
        if (composition.value?.positions.has(b.id)) {
          const layout = composition.value;
          c.placement = openPlacement(layout.positions, b.type, b.placement, false, layout.rowLimit);
          if (!c.placement) return notifySlideFull();
        }
        bs.splice(i + 1, 0, c);
        select(c.id);
      }
      if (a === "delete" && confirm("Удалить модуль?")) {
        const parent = entries.value.get(id)?.parents.at(-1);
        const affected = editPath.value.includes(id) || selected.value === id;
        bs.splice(i, 1);
        for (const sibling of bs) {
          if (sibling.pageOverlay?.targetId === id) sibling.pageOverlay = undefined;
        }
        if (affected)
          select(bs[Math.min(i, bs.length - 1)]?.id || parent?.id || null);
      }
    }
    function dragStart(event, kind, value) {
      const type = kind === "new" ? value : entries.value.get(value)?.block.type;
      drag.value = { kind, value, type };
      event.dataTransfer.effectAllowed = kind === "new" ? "copy" : "move";
      event.dataTransfer.setData("text/plain", value);
    }
    function dragEnd() {
      drag.value = null;
      over.value = null;
    }
    function insertionIndex(event, canvas, list) {
      const packed = canvas.classList.contains("page-layout-grid");
      if (over.value?.list === list) {
        const ghost = canvas.querySelector(":scope > .block-ghost")?.getBoundingClientRect();
        if (ghost && event.clientY >= ghost.top && event.clientY <= ghost.bottom &&
          (!packed || (event.clientX >= ghost.left && event.clientX <= ghost.right)))
          return over.value.at;
      }
      const cards = canvas.querySelectorAll(":scope > .block");
      if (packed) {
        const rows = new Map();
        cards.forEach((card, index) => {
          if (card.dataset.pageOverlay || card.classList.contains("page-moving-source")) return;
          const row = getComputedStyle(card).gridRowStart;
          const items = rows.get(row) ?? [];
          items.push({ index, rect: card.getBoundingClientRect() });
          rows.set(row, items);
        });
        for (const row of rows.values()) {
          if (event.clientY < row[0].rect.top) return row[0].index;
          if (row.some(({ rect }) => event.clientY <= rect.bottom)) {
            return row.find(({ rect }) => event.clientX < rect.left + rect.width / 2)?.index
              ?? row.at(-1).index + 1;
          }
        }
        return cards.length;
      }
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        if (event.clientY < rect.top + rect.height / 2) return i;
      }
      return cards.length;
    }
    function dropPlacement(event, canvas, list) {
      if (list !== canvasBlocks.value || !composition.value) return undefined;
      const { kind, value, type } = drag.value;
      const { positions: occupied, rowLimit } = composition.value;
      const positions = new Map(occupied);
      const previous = kind === "move" ? positions.get(value) : undefined;
      if (previous) positions.delete(value);
      if (!canvas.getBoundingClientRect().width)
        return openPlacement(positions, type, previous, false, rowLimit);
      const point = gridPoint(event, canvas);
      const size = previous || openPlacement(new Map(), type, undefined, false, rowLimit);
      if (kind === "new") return dropBox(positions, size, point, rowLimit) ||
        openPlacement(positions, type, undefined, false, rowLimit);
      const placement = openPlacement(
        positions, type, { ...size, ...point, y: Math.min(point.y, rowLimit - size.height) },
        false, rowLimit, true,
      );
      return placement;
    }
    function dragOver(
      event,
      list = canvasBlocks.value,
      canvas = document.getElementById("canvas"),
    ) {
      if (!drag.value) return;
      const { kind, value } = drag.value;
      if (kind === "move" && canvas.closest("#block-" + CSS.escape(value))) {
        over.value = null;
        return;
      }
      event.preventDefault();
      const placement = dropPlacement(event, canvas, list);
      event.dataTransfer.dropEffect = placement === null ? "none" : kind === "new" ? "copy" : "move";
      if (placement === null) {
        over.value = null;
        return;
      }
      const at = placement ? list.length : insertionIndex(event, canvas, list);
      if (over.value?.list !== list || over.value.at !== at ||
        over.value.placement?.x !== placement?.x || over.value.placement?.y !== placement?.y ||
        over.value.placement?.width !== placement?.width || over.value.placement?.height !== placement?.height)
        over.value = { list, at, placement };
    }
    function drop(
      event,
      list = canvasBlocks.value,
      canvas = document.getElementById("canvas"),
    ) {
      if (!drag.value) return;
      event.preventDefault();
      const { kind, value } = drag.value;
      const placement = dropPlacement(event, canvas, list);
      const index = placement ? list.length : insertionIndex(event, canvas, list);
      dragEnd();
      if (placement === null) return notifySlideFull();
      let at = index;
      if (kind === "new") {
        add(value, list, at, placement);
        return;
      }
      ({ list, at } = targetPosition(list, at));
      const source = entries.value.get(value);
      if (!source) return;
      for (const { block } of walkBlocks([source.block])) {
        if (childLists(block).includes(list)) return;
      }
      const from = source.list.indexOf(source.block);
      history.describe("Перенос модуля · " + types[source.block.type][0]);
      if (
        list === course.value.blocks &&
        !activeSlide.value &&
        course.value.slides?.length
      ) {
        source.block.slideId =
          (list[at] || list[at - 1])?.slideId || course.value.slides[0].id;
      }
      source.list.splice(from, 1);
      list.splice(
        source.list === list && from < at ? at - 1 : at,
        0,
        source.block,
      );
      if (list === course.value.blocks && activeSlide.value) {
        source.block.slideId = activeSlide.value.id;
        source.block.placement = placement;
        orderBySlide();
      }
      select(source.block.id);
    }
    const editPath = computed(() => {
      const entry = entries.value.get(editing.value);
      return entry ? [...entry.parents, entry.block].map((b) => b.id) : [];
    });
    const slideEditingBlock = computed(() =>
      composition.value?.positions.has(editPath.value[0])
        ? entries.value.get(editPath.value[0]).block
        : null,
    );
    async function editSlideBlock(id) {
      await select(id);
      await nextTick();
      document.getElementById("slide-module-editor")?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    }
    function finishEdit(id) {
      editing.value = entries.value.get(id)?.parents.at(-1)?.id || null;
      selected.value = editing.value || id;
    }
    provide("courseCanvas", {
      pick,
      activeSlide,
      course,
      transferSlide,
      selected,
      editPath,
      drag,
      over,
      add,
      select,
      finishEdit,
      action,
      notify,
      dragStart,
      dragEnd,
      dragOver,
      drop,
      setPlacement,
      setPageSize,
      editSlideBlock,
    });
    function toggle() {
      mode.value = mode.value === "edit" ? "preview" : "edit";
      previewKey.value++;
      window.scrollTo(0, 0);
    }
    function replace(c) {
      editing.value = null;
      course.value = c;
      selected.value = c.blocks[0]?.id || null;
      previewKey.value++;
      mode.value = "edit";
    }
    function setFormat(format) {
      const draft = course.value;
      if (format === "presentation" && !draft.slides?.length) {
        const slide = { id: uid(), title: "Начало курса", flexibleSize: slideLayout(draft.blocks).flexible };
        draft.slides = [slide];
        draft.blocks.forEach((block) => (block.slideId = slide.id));
      }
      if (draft.slides?.length) orderBySlide();
      draft.format = format;
    }
    function newCourse(example = false) {
      if (confirm("Заменить текущий курс? Сохраните JSON, если он нужен."))
        replace(
          example
            ? normalize(demo())
            : { version: 1, title: "Новый курс", description: "", blocks: [] },
        );
    }
    async function importJSON(e) {
      let file = e.target.files?.[0];
      if (!file) return;
      try {
        let c = normalize(JSON.parse(await file.text()));
        if (confirm("Заменить текущий курс импортированным?")) {
          history.describe("Импорт курса");
          replace(c);
          notify("Курс импортирован.");
        }
      } catch {
        notify("Не удалось импортировать JSON: проверьте формат.");
      } finally {
        e.target.value = "";
      }
    }
    const filename = () =>
      course.value.title
        .trim()
        .replace(/[^\p{L}\p{N}_ -]/gu, "")
        .slice(0, 80) || "course";
    function exportJSON() {
      exportFile(
        JSON.stringify(course.value, null, 2),
        filename() + ".json",
        "application/json;charset=utf-8",
      );
    }
    async function exportHTML() {
      const exported = visibleTree(course.value.blocks);
      const bad = Array.from(walkBlocks(exported), (entry) => entry.block).find(
        (b) =>
          b.type === "quiz" &&
          (!b.data.questions.length ||
            b.data.questions.some((q) => questionErrors(q).length)),
      );
      if (bad) {
        mode.value = "edit";
        select(bad.id, true);
        notify("Исправьте настройки видимых вопросов перед экспортом.");
        return;
      }
      try {
        if (course.value.format === "presentation") {
          for (const slide of course.value.slides) {
            const blocks = course.value.blocks.filter((block) => block.slideId === slide.id);
            const { positions } = slideLayout(blocks, slide);
            for (const block of exported) {
              if (positions.has(block.id)) block.placement = normalizePlacement(positions.get(block.id));
            }
          }
        }
        const html = await renderStudentPage({
          ...course.value,
          blocks: exported,
        });
        exportFile(html, filename() + ".html", "text/html;charset=utf-8");
        notify("HTML для обучающегося экспортирован.");
      } catch {
        notify(
          "Шаблон экспорта недоступен. Используйте автономную версию или запустите сборку проекта.",
        );
      }
    }
    if (!student) save();
    return {
      ...history,
      downloadOpen,
      inspectorOpen,
      toggleInspector,
      historyOpen,
      activeSlide,
      canvasBlocks,
      courseBackground,
      slideBackground,
      composition,
      pageComposition,
      overlayTargets,
      setOverlap,
      setPageOverlay,
      pick,
      setFlexibleSize,
      selectedPlacement,
      setPlacement,
      selectedPageSize,
      setPageSize,
      slideEditingBlock,
      finishEdit,
      chooseSlide,
      slideAction,
      transferSlide,
      course,
      student,
      selected,
      mode,
      editing,
      drag,
      dragOver,
      over,
      message,
      saveOK,
      importFile,
      previewKey,
      current,
      visible,
      groups,
      types,
      notify,
      save,
      select,
      add,
      action,
      dragStart,
      dragEnd,
      drop,
      toggle,
      newCourse,
      setFormat,
      importJSON,
      exportJSON,
      exportHTML,
    };
  },
};
</script>

<template>
  <header v-if="!student" class="top">
    <div class="brand">
      <div class="logo">▤</div>
      <div>
        <strong>Конструктор курса</strong
        ><small>Vue 3 · Редактор учебных материалов</small>
      </div>
    </div>
    <div class="actions">
      <a class="guide-button" href="?guide" target="_blank" rel="noopener">Как собрать курс</a>
      <div v-if="mode === 'edit'" class="history-controls">
        <button
          :disabled="!canUndo"
          title="Отменить (Ctrl/⌘ + Z)"
          @click="restore(cursor - 1)"
        >
          ↶ Отменить
        </button>
        <button
          :disabled="!canRedo"
          title="Повторить (Ctrl/⌘ + Shift + Z)"
          @click="restore(cursor + 1)"
        >
          ↷ Повторить
        </button>
        <button
          :aria-expanded="historyOpen"
          aria-controls="course-history"
          @click="historyOpen = !historyOpen"
        >
          История
        </button>
        <section
          v-if="historyOpen"
          id="course-history"
          class="history-panel"
          aria-label="История изменений"
        >
          <div class="settings-bar">
            <strong>История изменений</strong
            ><button aria-label="Закрыть историю" @click="historyOpen = false">
              ×
            </button>
          </div>
          <ol reversed>
            <li v-for="step in revisions" :key="step.index">
              <button
                :aria-current="cursor === step.index ? 'step' : undefined"
                @click="restore(step.index)"
              >
                <time>{{
                  new Date(step.time).toLocaleTimeString("ru", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                }}</time>
                {{ step.label }}
              </button>
            </li>
          </ol>
        </section>
      </div>
      <span class="status" role="status" title="Черновик сохраняется в этом браузере">{{ saveOK ? "Сохранено" : "Не сохранено" }}</span>
      <button v-if="!saveOK" @click="save(true)">Повторить сохранение</button>
      <button @click="importFile.click()">Импорт</button>
      <div class="download-control" @focusout="!$event.currentTarget.contains($event.relatedTarget) && (downloadOpen=false)"
        @keydown.esc.stop="downloadOpen=false; $refs.downloadToggle.focus()">
        <button ref="downloadToggle" aria-controls="download-options" :aria-expanded="downloadOpen" @click="downloadOpen=!downloadOpen">Скачать ▾</button>
        <div v-if="downloadOpen" id="download-options" class="download-options">
          <button @click="downloadOpen=false; $refs.downloadToggle.focus(); exportHTML()">Урок для сотрудника (.html)</button>
          <button @click="downloadOpen=false; $refs.downloadToggle.focus(); exportJSON()">Исходник для редактирования (.json)</button>
        </div>
      </div>
      <button class="primary" @click="toggle">{{ mode === "edit" ? "▷ Предпросмотр" : "← Редактор" }}</button>
    </div>
  </header>
  <div
    v-if="mode === 'edit'"
    class="layout"
    :class="{ 'inspector-closed': !inspectorOpen }"
  >
    <aside class="palette">
      <div class="sticky">
        <template v-for="(items, g) in groups" :key="g"
          ><div class="section-label">{{ g }}</div>
          <button
            v-for="item in items"
            :key="item.type"
            class="palette-btn"
            draggable="true"
            @dragstart="dragStart($event, 'new', item.type)"
            @dragend="dragEnd"
            @click="add(item.type)"
          >
            <ModuleIcon :type="item.type" />
            {{ item.title }}
          </button></template
        >
        <p class="palette-note">
          Перетащите модуль на полотно или нажмите, чтобы добавить в конец.
        </p>
      </div>
    </aside>
    <main
      class="workspace"
      :class="{ 'custom-background': !activeSlide && courseBackground }"
      :style="activeSlide ? null : courseBackground"
      @dragover="dragOver"
      @drop="drop"
      @dragleave="
        !$event.currentTarget.contains($event.relatedTarget) && (over = null)
      "
    >
      <div class="workspace-inner">
        <div class="course-head">
          <div class="eyebrow">Учебная страница · черновик</div>
          <h1>{{ course.title }}</h1>
          <p>{{ course.description }}</p>
        </div>
        <div class="workspace-bar">
          <span
            >Модули: {{ course.blocks.length }} · Видимые:
            {{ visible.length }}</span
          >
          <div class="canvas-tools">
            <select
              v-if="canvasBlocks.some(block => block.allowOverlap)"
              class="builder-select layer-picker" aria-label="Модуль на полотне"
              :value="canvasBlocks.some(block => block.id === selected) ? selected : ''"
              @change="pick($event.target.value)"
            >
              <option value="" disabled>Модуль на полотне</option>
              <option v-for="(block, index) in canvasBlocks" :key="block.id" :value="block.id">
                {{ index + 1 }} · {{ types[block.type][0] }}
              </option>
            </select>
            <button class="ghost small" @click="select(null, true)">
              Настройки курса
            </button>
            <button
              class="small panel-toggle"
              aria-controls="inspectorPane"
              :aria-expanded="inspectorOpen"
              @click="toggleInspector"
            >
              {{ inspectorOpen ? "Свернуть параметры" : "Параметры" }}
            </button>
          </div>
        </div>
        <SlideEditor
          v-if="activeSlide"
          :slides="course.slides"
          :active="activeSlide"
          :flexible-size="composition.flexible"
          :dragging="!!drag"
          @select="chooseSlide"
          @action="slideAction"
          @hover-target="over = null"
          @transfer="transferSlide"
          @flexible-size="setFlexibleSize"
          @notify="notify"
        />
        <div v-if="composition || (pageComposition?.overlapping && selectedPageSize)" class="slide-composition-tools">
          <span v-if="composition">Перетащите модуль за ручку. Потяните угол, чтобы изменить размер.</span>
          <BlockActions
            v-if="selectedPlacement || selectedPageSize"
            :key="current.id" :block="current" :composition="Boolean(composition)"
            :index="canvasBlocks.indexOf(current)" :count="canvasBlocks.length"
          />
        </div>
        <div
          class="slide-canvas"
          :class="{
            'custom-background': activeSlide && slideBackground,
            'composition-surface': composition,
            'standard-slide': composition && !composition.flexible,
          }"
          :style="activeSlide ? slideBackground : null"
        >
          <BlockCanvas
            id="canvas" :key="activeSlide?.id || 'page'"
            :blocks="canvasBlocks" :composition="composition" :page-sizing="!activeSlide"
            :page-composition="pageComposition"
          />
        </div>
        <section v-if="slideEditingBlock" id="slide-module-editor" class="slide-module-editor">
          <div class="settings-bar">
            <strong>{{ types[slideEditingBlock.type][0] }}</strong>
            <button type="button" class="small" @click="finishEdit(slideEditingBlock.id)">Закрыть редактор</button>
          </div>
          <ModuleEditor :key="slideEditingBlock.id" :block="slideEditingBlock" @notify="notify" />
        </section>
      </div>
    </main>
    <aside v-show="inspectorOpen" id="inspectorPane" class="inspector">
      <div class="sticky">
        <ModuleSettings
          v-if="current"
          :block="current"
          :placement="selectedPlacement"
          :page-size="selectedPageSize"
          :overlay-targets="overlayTargets"
          @settings="select(null)"
          @placement="setPlacement(current.id, $event)"
          @page-size="setPageSize(current.id, $event)"
          @allow-overlap="setOverlap"
          @page-overlay="setPageOverlay"
        /><template v-else
          ><div class="eyebrow">{{ activeSlide ? "Параметры презентации" : "Параметры страницы" }}</div>
          <h2 class="inspector-title">Настройки курса</h2>
          <label class="field"
            ><span class="field-label">Формат просмотра</span>
            <select
              class="builder-select"
              :value="course.format || 'page'"
              @change="setFormat($event.target.value)"
            >
              <option value="page">Страница</option>
              <option value="presentation">Презентация</option>
            </select>
          </label>
          <Field label="Название курса" v-model="course.title" /><Field
            label="Описание"
            kind="textarea"
            v-model="course.description"
          />
          <BackgroundField
            v-if="activeSlide"
            key="presentation-background"
            label="Фон всех слайдов"
            :model-value="course.presentationBackground"
            @update:model-value="course.presentationBackground = $event || null"
            @notify="notify"
          />
          <BackgroundField v-else key="page-background" label="Фон курса" v-model="course.background" @notify="notify" />
          <div class="divider"></div>
          <button class="wide" @click="newCourse()">＋ Новый пустой курс</button
          ><button
            class="wide"
            @click="newCourse(true)"
          >
            Восстановить пример
          </button></template
        >
      </div>
    </aside>
  </div>
  <CourseLesson v-else :key="previewKey" :course="course" :student="student" />
  <input
    v-if="!student"
    ref="importFile"
    type="file"
    accept="application/json,.json"
    hidden
    @change="importJSON"
  />
  <div v-if="message" class="toast" role="status">{{ message }}</div>
</template>
