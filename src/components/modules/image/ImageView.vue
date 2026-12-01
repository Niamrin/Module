<script setup>
import { computed, shallowRef } from "vue";
import MediaImage from "../../MediaImage.vue";
import { imageRotation, safeMedia } from "../../../model.js";

const props = defineProps({
  blockId: String,
  student: Boolean,
  interactive: Boolean,
  data: Object,
});
const source = computed(() => safeMedia(props.data.src));
const rotation = computed(() => imageRotation(props.data.rotation));
const sideways = computed(() => rotation.value % 180 !== 0);
const size = shallowRef(null);
function readSize({ target }) {
  size.value = { source: source.value, width: target.naturalWidth, height: target.naturalHeight };
}
const imageStyle = computed(() => {
  const dimensions = size.value?.source === source.value ? size.value : null;
  const ratio = dimensions?.width && dimensions?.height
    ? dimensions.width / dimensions.height : 1;
  return {
    "--image-width": props.data.width + "%",
    "--image-rotation": rotation.value + "deg",
    "--image-ratio": sideways.value ? 1 / ratio : ratio,
  };
});
</script>

<template>
  <figure class="image-module" :class="{ 'fill-image-box': data.fillBox && source }" :style="imageStyle">
    <div
      class="media-wrap image-frame"
      :class="{ 'image-sideways': sideways && source }"
    >
      <MediaImage
        :key="source"
        :src="source"
        :alt="data.alt"
        @load="readSize"
      />
    </div>
    <figcaption v-if="data.caption" class="caption">{{ data.caption }}</figcaption>
  </figure>
</template>
