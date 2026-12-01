<script setup>
import {
  ClipboardCheck, FileText, Film, GalleryHorizontalEnd, Image, List, MapPin,
  PanelsTopLeft, SquareChevronDown, Video,
} from "@lucide/vue";

defineProps({ type: String });

const icons = {
  text: FileText,
  list: List,
  image: Image,
  carousel: GalleryHorizontalEnd,
  mapping: MapPin,
  video: Video,
  animation: Film,
  tabs: PanelsTopLeft,
  spoiler: SquareChevronDown,
  quiz: ClipboardCheck,
};
</script>

<template>
  <span class="glyph" aria-hidden="true">
    <component :is="icons[type]" :size="18" :stroke-width="1.8" />
  </span>
</template>
