import type { CountQuestion } from '../types';
import type { Rng } from './generator';

export interface ItemSlot {
  x: number;
  y: number;
  hitSize: number;
  spriteSize: number;
}

export interface TenFrameMeta {
  topRowY: number;
  bottomRowY: number;
  cellSize: number;
  colXs: number[];
}

export interface CountLayoutResult {
  slots: ItemSlot[];
  tenFrameMeta?: TenFrameMeta;
}

const SCATTER_BOUNDS = {
  minX: 320,
  maxX: 1600,
  minY: 285,
  maxY: 635,
  hitSize: 148,
  spriteSize: 132,
  minCenterDist: 192,
};

function computeRowLayout(total: number): CountLayoutResult {
  const slots: ItemSlot[] = [];
  if (total <= 5) {
    const hitSize = 168;
    const spriteSize = 148;
    const step = 236; // 净间距 68px >= 40px
    const startX = 960 - ((total - 1) * step) / 2;
    for (let i = 0; i < total; i++) {
      slots.push({ x: startX + i * step, y: 455, hitSize, spriteSize });
    }
    return { slots };
  }

  const topCount = Math.ceil(total / 2);
  const bottomCount = total - topCount;
  const hitSize = 156;
  const spriteSize = 136;
  const step = 220; // 净间距 64px >= 40px

  const topStartX = 960 - ((topCount - 1) * step) / 2;
  for (let i = 0; i < topCount; i++) {
    slots.push({ x: topStartX + i * step, y: 345, hitSize, spriteSize });
  }

  const bottomStartX = 960 - ((bottomCount - 1) * step) / 2;
  for (let i = 0; i < bottomCount; i++) {
    slots.push({ x: bottomStartX + i * step, y: 565, hitSize, spriteSize });
  }

  return { slots };
}

function isFarEnough(x: number, y: number, placed: readonly ItemSlot[], minDist: number): boolean {
  const minDistSq = minDist * minDist;
  for (const p of placed) {
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy < minDistSq) return false;
  }
  return true;
}

function computeScatterLayout(total: number, rng: Rng): CountLayoutResult {
  const { minX, maxX, minY, maxY, hitSize, spriteSize, minCenterDist } = SCATTER_BOUNDS;

  for (let round = 0; round < 10; round++) {
    const placed: ItemSlot[] = [];
    let failed = false;

    for (let i = 0; i < total; i++) {
      let found = false;
      for (let attempt = 0; attempt < 250; attempt++) {
        const x = Math.round(minX + rng() * (maxX - minX));
        const y = Math.round(minY + rng() * (maxY - minY));
        if (isFarEnough(x, y, placed, minCenterDist)) {
          placed.push({ x, y, hitSize, spriteSize });
          found = true;
          break;
        }
      }
      if (!found) {
        failed = true;
        break;
      }
    }

    if (!failed) {
      return { slots: placed };
    }
  }

  // 兜底：保证任意两点中心距 ≥ 192px 的交错网格加安全微抖动
  const cols = Math.min(5, Math.max(3, Math.ceil(total / 2)));
  const rows = Math.ceil(total / cols);
  const colStep = Math.max(220, Math.floor((maxX - minX) / Math.max(1, cols - 1)));
  const rowStep = Math.max(210, Math.floor((maxY - minY) / Math.max(1, rows - 1)));
  const startX = 960 - ((cols - 1) * colStep) / 2;
  const startY = 460 - ((rows - 1) * rowStep) / 2;

  const fallback: ItemSlot[] = [];
  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const jitterX = Math.round((rng() - 0.5) * 20);
    const jitterY = Math.round((rng() - 0.5) * 16);
    fallback.push({
      x: startX + c * colStep + jitterX,
      y: startY + r * rowStep + jitterY,
      hitSize,
      spriteSize,
    });
  }
  return { slots: fallback };
}

function computeTenFrameLayout(total: number): CountLayoutResult {
  const cellSize = 140;
  const colStep = 180; // 净间距 40px >= 40px
  const topRowY = 350;
  const bottomRowY = 555; // 垂直中心距 205px，净间距 65px >= 40px
  const colXs = Array.from({ length: 10 }, (_, c) => 150 + c * colStep);

  const slots: ItemSlot[] = [];
  const topCount = Math.min(10, total);
  for (let c = 0; c < topCount; c++) {
    slots.push({ x: colXs[c], y: topRowY, hitSize: cellSize, spriteSize: 114 });
  }
  const bottomCount = Math.max(0, total - 10);
  for (let c = 0; c < bottomCount; c++) {
    slots.push({ x: colXs[c], y: bottomRowY, hitSize: cellSize, spriteSize: 114 });
  }

  return {
    slots,
    tenFrameMeta: { topRowY, bottomRowY, cellSize, colXs },
  };
}

/** 计算数一数物件的布局坐标，确保全部热区 ≥ 140×140 且相邻净间距 ≥ 40px。 */
export function computeCountLayout(
  layout: CountQuestion['layout'],
  total: number,
  rng: Rng = Math.random,
): CountLayoutResult {
  if (layout === 'tenFrame') {
    return computeTenFrameLayout(total);
  }
  if (layout === 'scatter') {
    return computeScatterLayout(total, rng);
  }
  return computeRowLayout(total);
}
