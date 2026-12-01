export function normalizePageOverlay(value) {
  if (typeof value?.targetId !== "string" || !/^[\w-]{1,100}$/.test(value.targetId))
    return undefined;
  const offset = Number.isFinite(value.offset) ? Math.min(300, Math.max(0, Math.round(value.offset))) : 24;
  return { targetId: value.targetId, offset };
}

export function pageLayout(blocks, firstRow = 1, forceGrid = false) {
  const bases = new Set(blocks.filter(block => block.allowOverlap && !block.pageOverlay).map(block => block.id));
  const overlays = new Map();
  for (const block of blocks) {
    const overlay = normalizePageOverlay(block.pageOverlay);
    if (overlay && bases.has(overlay.targetId)) overlays.set(block.id, overlay);
  }
  const rows = [];
  let current = null;
  let mobileRow = firstRow;
  for (const block of blocks) {
    if (overlays.has(block.id)) continue;
    const { width } = normalizePageSize(block.pageSize);
    if (!current || current.width + width > 100) {
      current = { width: 0, items: [] };
      rows.push(current);
    }
    current.items.push({ id: block.id, width, mobileRow: mobileRow++ });
    current.width += width;
  }
  if (!forceGrid && !overlays.size && rows.every(row => row.items.length === 1)) return null;

  const positions = new Map();
  for (const [index, row] of rows.entries()) {
    let column = Math.floor((100 - row.width) / 2) + 1;
    for (const item of row.items) {
      positions.set(item.id, {
        column, width: item.width, row: firstRow + index,
        mobileRow: item.mobileRow, sharingRow: row.items.length > 1,
      });
      column += item.width;
    }
  }
  for (const [index, block] of blocks.entries()) {
    const overlay = overlays.get(block.id);
    if (!overlay) continue;
    const base = positions.get(overlay.targetId);
    const width = Math.min(base.width, normalizePageSize(block.pageSize).width);
    positions.set(block.id, {
      ...base, column: base.column + Math.floor((base.width - width) / 2),
      width, offset: overlay.offset, layer: index + 2,
    });
  }
  return { positions, overlapping: overlays.size > 0 };
}

export function pagePositionStyle(position) {
  if (!position) return undefined;
  return {
    "--page-column": `${position.column} / span ${position.width}`,
    "--page-row": position.row,
    "--page-mobile-row": position.mobileRow,
    "--page-side-gap": position.sharingRow ? "4px" : undefined,
    marginBlockStart: position.offset ? position.offset + "px" : undefined,
    zIndex: position.layer,
  };
}
import { normalizePageSize } from "./page-size.js";
