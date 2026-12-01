<script setup>
import { computed } from "vue";
import MediaImage from "../../MediaImage.vue";
import { safeMedia } from "../../../model.js";

const props = defineProps({
  blockId: String,
  student: Boolean,
  data: Object,
  interactive: Boolean,
});
const source = computed(() => {
  const { src, format } = props.data;
  const value = src.trim();
  if (value.startsWith("data:")) {
    if (/^data:image\/gif[;,]/i.test(value)) return { url: safeMedia(value), video: false };
    if (/^data:video\/(mp4|webm)[;,]/i.test(value))
      return { url: safeMedia(value, "video"), video: true };
    return null;
  }
  const url = safeMedia(value);
  if (!url) return null;
  const video = format === "video" ||
    (format !== "gif" && /\.(mp4|webm)$/i.test(new URL(url).pathname));
  return { url, video };
});
</script>

<template>
  <figure>
    <div v-if="!source?.url" class="placeholder">Добавьте GIF или короткий ролик</div>
    <video
      v-else-if="source.video"
      class="video animation-video"
      :src="source.url"
      :aria-label="data.alt || data.caption || 'Короткий ролик'"
      :controls="interactive"
      preload="metadata"
      playsinline
    ></video>
    <div v-else class="media-wrap">
      <MediaImage :src="source.url" :alt="data.alt" />
    </div>
    <figcaption v-if="data.caption" class="caption">{{ data.caption }}</figcaption>
  </figure>
</template>
