<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import { rich, encodeRich, markerColor, defaultMarkerColor } from "../model.js";

const props = defineProps({ label: String, modelValue: String });
const emit = defineEmits(["update:modelValue"]);
const host = ref(null);
const heading = ref(0);
const active = ref({});
let editor;
let lastValue;

const yellowMarker = "#ffe89b";
const markerColors = [
  { label: "Красный", value: "#ffb8b8" },
  { label: "Зелёный", value: "#bcebb2" },
  { label: "Жёлтый", value: yellowMarker },
  { label: "Оранжевый", value: "#ffc78f" },
  { label: "Синий", value: "#bde3ff" },
];
const marker = ref(yellowMarker);
const ColorHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: el => markerColor(el.dataset.marker),
        renderHTML: attrs => {
          const color = markerColor(attrs.color);
          return color ? { "data-marker": color, style: "background-color: " + color } : {};
        },
      },
    };
  },
});
function chooseColor(event) {
  const color = event.target.value;
  event.target.value = "";
  if (!color) return;
  marker.value = color;
  editor.chain().focus().setHighlight({ color }).run();
}

const tools = [
  { name: "bold", label: "Полужирный", text: "Ж", command: "toggleBold" },
  { name: "italic", label: "Курсив", text: "К", command: "toggleItalic" },
  { name: "underline", label: "Подчёркивание", text: "Ч", command: "toggleUnderline" },
  { name: "highlight", label: "Маркер", text: "Маркер", command: "toggleHighlight" },
];

function updateToolbar(instance) {
  if (instance.isActive("highlight"))
    marker.value = instance.getAttributes("highlight").color || defaultMarkerColor;
  heading.value = instance.getAttributes("heading").level || 0;
  active.value = Object.fromEntries(tools.map(tool => [tool.name, instance.isActive(tool.name)]));
  active.value.list = instance.isActive("bulletList") || instance.isActive("orderedList");
}

function chooseList(event) {
  const command = event.target.value;
  event.target.value = "";
  if (command) editor.chain().focus()[command]().run();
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
        <button v-for="tool in tools" :key="tool.name" type="button"
          :class="'format-' + tool.name"
          :title="tool.name === 'highlight' ? tool.label + ' · ' + marker : tool.label"
          :aria-label="tool.label"
          :aria-pressed="active[tool.name] || false" @mousedown.prevent
          @click="tool.name==='highlight' ? editor.chain().focus().toggleHighlight({color:marker}).run() : editor.chain().focus()[tool.command]().run()">
          <span v-if="tool.name === 'highlight'" class="marker-swatch" aria-hidden="true"
            :style="{ backgroundColor: marker }"></span>{{ tool.text }}
        </button>
        <select class="builder-select" title="Цвет маркера" aria-label="Цвет маркера"
          value="" @change="chooseColor">
          <option value="" disabled hidden>Цвет</option>
          <option v-for="color in markerColors" :key="color.value" :value="color.value">
            {{ color.label }}
          </option>
        </select>
        <select class="builder-select format-list" :class="{ 'list-active': active.list }"
          aria-label="Список" value="" @change="chooseList">
          <option value="" hidden>Список</option>
          <option value="toggleBulletList">• Маркированный</option>
          <option value="toggleOrderedList">1. Нумерованный</option>
        </select>
      </div>
      <div ref="host"></div>
    </div>
  </div>
</template>
