function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function normalizePageSize(size) {
  return {
    width: Number.isFinite(size?.width) ? clamp(size.width, 25, 100) : 100,
    height: Number.isFinite(size?.height) && size.height > 0
      ? clamp(size.height, 80, 3000)
      : 0,
  };
}

export function pageSizeStyle(size) {
  if (!size) return undefined;
  return {
    "--page-module-width": size.width + "%",
    "--page-module-height": size.height ? size.height + "px" : undefined,
  };
}
