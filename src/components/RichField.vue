<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { rich, encodeRich } from "../model.js";

const props = defineProps({ label: String, modelValue: String });
const emit = defineEmits(["update:modelValue"]);
const host = ref(null);
const heading = ref(0);
const active = ref({});
let editor;
let lastValue;

const colors = {
  lime: "Салатовый", yellow: "Жёлтый", blue: "Голубой",
  pink: "Розовый", purple: "Сиреневый", green: "Мятный",
};
const marker = ref("lime");
const paletteOpen = ref(false);
const ColorHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: el => Object.hasOwn(colors, el.dataset.marker) ? el.dataset.marker : null,
        renderHTML: attrs => Object.hasOwn(colors, attrs.color) ? { "data-marker": attrs.color } : {},
      },
    };
  },
});
function chooseColor(color) {
  marker.value = color;
  paletteOpen.value = false;
  editor.chain().focus().setHighlight({color}).run();
}

const tools = [
  { name: "bold", label: "Полужирный", text: "Ж", command: "toggleBold" },
  { name: "italic", label: "Курсив", text: "К", command: "toggleItalic" },
  { name: "underline", label: "Подчёркивание", text: "Ч", command: "toggleUnderline" },
  { name: "highlight", label: "Маркер", text: "Маркер", command: "toggleHighlight" },
  { name: "bulletList", label: "Маркированный список", text: "• Список", command: "toggleBulletList" },
  { name: "orderedList", label: "Нумерованный список", text: "1. Список", command: "toggleOrderedList" },
];

function updateToolbar(instance) {
  if (instance.isActive("highlight")) marker.value = instance.getAttributes("highlight").color || "lime";
  heading.value = instance.getAttributes("heading").level || 0;
  active.value = Object.fromEntries(tools.map(tool => [tool.name, instance.isActive(tool.name)]));
}

function setHeading(level) {
  const chain = editor.chain().focus();
  if (level) chain.setHeading({ level }).run();
  else chain.setParagraph().run();
}

onMounted(() => {
  lastValue = props.modelValue;
  editor = new Editor({
    element: host.value,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        blockquote: false, code: false, codeBlock: false, horizontalRule: false,
        link: false, strike: false, trailingNode: false,
      }),
      ColorHighlight,
    ],
    content: rich(props.modelValue),
    editorProps: { attributes: {
      class: "rich writing-area", role: "textbox", "aria-multiline": "true",
      "aria-label": props.label,
    } },
    onTransaction: ({editor}) => updateToolbar(editor),
    onUpdate: ({editor}) => {
      lastValue = encodeRich(editor.getHTML());
      emit("update:modelValue", lastValue);
    },
  });
  updateToolbar(editor);
});

watch(() => props.modelValue, value => {
  if (editor && value !== lastValue) {
    lastValue = value;
    editor.commands.setContent(rich(value), { emitUpdate: false });
  }
});
onBeforeUnmount(() => editor?.destroy());
</script>

<template>
  <div class="field">
    <span class="field-label">{{ label }}</span>
    <div class="writing-frame">
      <div class="writing-tools" role="group" aria-label="Форматирование текста">
        <select class="builder-select" aria-label="Стиль абзаца" :value="heading" @change="setHeading(Number($event.target.value))">
          <option :value="0">Абзац</option>
          <option v-for="n in 4" :key="n" :value="n">Заголовок {{ n }}</option>
        </select>
        <template v-for="tool in tools" :key="tool.name">
        <button type="button"
          :class="'format-' + tool.name" :title="tool.label" :aria-label="tool.label"
          :aria-pressed="active[tool.name] || false" @mousedown.prevent
          @click="tool.name==='highlight' ? editor.chain().focus().toggleHighlight({color:marker}).run() : editor.chain().focus()[tool.command]().run()">{{ tool.text }}</button>
        <button v-if="tool.name==='highlight'" type="button" class="marker-picker"
          :title="'Цвет маркера: '+colors[marker]" aria-label="Цвет маркера" :aria-expanded="paletteOpen"
          @mousedown.prevent @click="paletteOpen=!paletteOpen"><span class="marker-swatch" :data-marker="marker"></span>▾</button>
        </template>
        <div v-if="paletteOpen" class="marker-palette" role="group" aria-label="Палитра маркера"
          @keydown.esc.prevent="paletteOpen=false; editor.commands.focus()">
          <button v-for="(label,color) in colors" :key="color" type="button" :aria-label="label"
            :title="label" :aria-pressed="marker===color" @mousedown.prevent @click="chooseColor(color)">
            <span class="marker-swatch" :data-marker="color"></span>
          </button>
        </div>
      </div>
      <div ref="host"></div>
    </div>
  </div>
</template>
