const columns = 12;
export const standardSlideRows = 8;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function normalizePlacement(value) {
  if (!value || ![value.x, value.y, value.width, value.height].every(Number.isFinite))
    return undefined;
  const width = clamp(Math.round(value.width), 2, columns);
  return {
    x: clamp(Math.round(value.x), 0, columns - width),
    y: clamp(Math.round(value.y), 0, 9999),
    width,
    height: clamp(Math.round(value.height), 2, 40),
  };
}

export function placementFits(box, positions, ignoreId, rowLimit = Infinity, overlap = false) {
  if (box.y + box.height > rowLimit) return false;
  for (const [id, other] of positions) {
    if (id !== ignoreId && !(overlap && (box.allowOverlap || other.allowOverlap)) &&
      box.x < other.x + other.width && box.x + box.width > other.x &&
      box.y < other.y + other.height && box.y + box.height > other.y)
      return false;
  }
  return true;
}

const longModules = new Set(["image", "carousel", "mapping", "video", "animation", "quiz"]);

function findSpace(positions, width, height, rowLimit, lastRow = rowLimit - height) {
  for (let y = 0; y <= lastRow; y++) {
    for (let x = 0; x <= columns - width; x++) {
      const box = { x, y, width, height };
      if (placementFits(box, positions)) return box;
    }
  }
  return null;
}

export function openPlacement(positions, type, requested, fullWidth = false, rowLimit = Infinity, overlap = false) {
  const width = requested?.width ?? (fullWidth ? columns : 6);
  const height = requested?.height ?? (rowLimit === Infinity ? (longModules.has(type) ? 7 : 5) : 4);
  const preferred = requested && normalizePlacement({ ...requested, width, height });
  if (preferred && placementFits(preferred, positions, undefined, rowLimit, overlap)) return preferred;
  const usual = findSpace(positions, width, height, rowLimit);
  if (requested || fullWidth) return usual;
  if (rowLimit === Infinity) {
    // Keep the new module beside existing ones when an earlier row has a narrower opening.
    for (let w = width - 1; w >= 2 && usual.y > 0; w--) {
      const box = findSpace(positions, w, height, rowLimit, usual.y - 1);
      if (box) return box;
    }
    return usual;
  }
  if (usual) return usual;
  for (let w = width; w >= 2; w--) {
    for (let h = height; h >= 2; h--) {
      const box = findSpace(positions, w, h, rowLimit);
      if (box) return box;
    }
  }
  return null;
}

export function dropBox(positions, size, point, rowLimit) {
  for (let width = size.width; width >= 2; width--) {
    for (let height = size.height; height >= 2; height--) {
      const box = normalizePlacement({
        ...point, y: Math.min(point.y, rowLimit - height), width, height,
      });
      if (placementFits(box, positions, undefined, rowLimit, true)) return box;
    }
  }
  return null;
}

export function slideLayout(blocks, slide) {
  const positions = new Map();
  let overlapping = false;
  for (const block of blocks) {
    const box = normalizePlacement(block.placement);
    if (!box) continue;
    box.allowOverlap = block.allowOverlap;
    if (placementFits(box, positions, undefined, Infinity, true)) {
      overlapping ||= !placementFits(box, positions);
      positions.set(block.id, box);
    }
  }
  for (const block of blocks) {
    if (!positions.has(block.id))
      positions.set(block.id, {
        ...openPlacement(positions, block.type, undefined, true),
        allowOverlap: block.allowOverlap,
      });
  }
  const rows = [...positions.values()].reduce(
    (count, box) => Math.max(count, box.y + box.height), standardSlideRows,
  );
  const flexible = slide?.flexibleSize === true || rows > standardSlideRows;
  const layers = new Map(blocks.some(block => block.allowOverlap) ? blocks.map((block, index) => [
    block.id, index + 1 + (block.allowOverlap ? 0 : blocks.length),
  ]) : []);
  return { positions, layers, rows, flexible, overlapping, rowLimit: flexible ? Infinity : standardSlideRows };
}

export function placementStyle(box, zIndex) {
  return box ? {
    gridColumn: `${box.x + 1} / span ${box.width}`,
    gridRow: `${box.y + 1} / span ${box.height}`,
    zIndex,
  } : undefined;
}

export function gridStep(grid) {
  const style = getComputedStyle(grid);
  return {
    x: (grid.clientWidth + parseFloat(style.columnGap)) / columns,
    y: parseFloat(style.gridTemplateRows) + parseFloat(style.rowGap),
  };
}

export function gridPoint(event, grid) {
  const rect = grid.getBoundingClientRect();
  const step = gridStep(grid);
  return {
    x: Math.floor((event.clientX - rect.left) / step.x),
    y: Math.floor((event.clientY - rect.top) / step.y),
  };
}
