<script>
import { computed } from "vue";

const fields = {
  image: { url: "Ссылка на изображение", upload: "Загрузить изображение", accept: "image/*" },
  video: { url: "Ссылка на видео", upload: "Загрузить видео", accept: "video/*" },
  animation: {
    url: "Ссылка на GIF или ролик",
    upload: "Загрузить GIF или ролик",
    accept: "image/gif,video/mp4,video/webm",
  },
};

export default {
  props: { modelValue: String, kind: { type: String, default: "image" } },
  emits: ["update:modelValue", "notify"],
  setup(props, { emit }) {
    const field = computed(() => fields[props.kind]);
    let sourceVersion = 0;
    function setSource(value) {
      sourceVersion++;
      emit("update:modelValue", value);
    }
    function upload(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      e.target.value = "";
      const version = ++sourceVersion;
      const supported = props.kind === "animation"
        ? field.value.accept.split(",").includes(file.type)
        : file.type.startsWith(props.kind + "/");
      if (!supported) {
        emit("notify", props.kind === "animation"
          ? "Выберите GIF, MP4 или WebM."
          : "Выберите файл подходящего типа.");
        return;
      }
      if (file.size > 30 * 1024 * 1024) {
        emit("notify", "Файл больше 30 МБ. Используйте ссылку.");
        return;
      }
      const r = new FileReader();
      const originalSource = props.modelValue;
      r.onload = () => {
        if (version === sourceVersion && props.modelValue === originalSource)
          setSource(String(r.result));
      };
      r.onerror = () => {
        if (version === sourceVersion) emit("notify", "Не удалось прочитать файл.");
      };
      r.readAsDataURL(file);
    }
    return { field, upload, setSource };
  },
};
</script>

<template>
  <div class="field">
    <label class="field-label">{{ field.url }}</label
    ><input
      type="text"
      :aria-label="field.url"
      :value="modelValue?.startsWith('data:') ? '' : modelValue"
      placeholder="https://…"
      @input="setSource($event.target.value)"
    />
    <p v-if="modelValue?.startsWith('data:')" class="help">
      Файл встроен в курс.
    </p>
    <input
      type="file"
      :aria-label="field.upload"
      :accept="field.accept"
      @change="upload"
    /><button
      v-if="modelValue"
      class="small"
      @click="setSource('')"
    >
      Очистить источник
    </button>
  </div>
</template>
