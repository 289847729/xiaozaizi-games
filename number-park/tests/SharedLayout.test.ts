import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH, MIN_HIT_SIZE, MIN_ITEM_GAP } from '../src/config';
import {
  computeAdditionPictureLayout,
  computeSubtractionPictureLayout,
  type ItemSlot,
} from '../src/games/shared/ItemGroup';
import { computeTenFrameLayout } from '../src/games/shared/TenFrame';

function assertValidSlots(slots: readonly ItemSlot[]) {
  for (let i = 0; i < slots.length; i++) {
    const a = slots[i];
    expect(a.hitSize).toBeGreaterThanOrEqual(MIN_HIT_SIZE);
    expect(a.x - a.hitSize / 2).toBeGreaterThanOrEqual(0);
    expect(a.x + a.hitSize / 2).toBeLessThanOrEqual(GAME_WIDTH);
    // 舞台安全区间（不遮挡上方 y=222 算式栏与下方 y=890 数字卡）
    expect(a.y - a.hitSize / 2).toBeGreaterThanOrEqual(296);
    expect(a.y + a.hitSize / 2).toBeLessThanOrEqual(Math.min(GAME_HEIGHT, 784));

    for (let j = i + 1; j < slots.length; j++) {
      const b = slots[j];
      const centerDist = Math.hypot(a.x - b.x, a.y - b.y);
      const edgeGap = centerDist - (a.hitSize + b.hitSize) / 2;
      expect(edgeGap).toBeGreaterThanOrEqual(MIN_ITEM_GAP);
    }
  }
}

describe('SharedLayout', () => {
  it('L1~L2 全部加法组合热区 ≥ 140×140、位于安全区且相邻净间距 ≥ 40px', () => {
    for (let a = 1; a <= 9; a++) {
      for (let b = 1; a + b <= 10; b++) {
        const layout = computeAdditionPictureLayout(a, b);
        expect(layout.leftSlots).toHaveLength(a);
        expect(layout.rightSlots).toHaveLength(b);
        assertValidSlots([...layout.leftSlots, ...layout.rightSlots]);
      }
    }
  });

  it('L3 全部减法数量（2~10）热区 ≥ 140×140、位于安全区且相邻净间距 ≥ 40px', () => {
    for (let a = 2; a <= 10; a++) {
      const layout = computeSubtractionPictureLayout(a);
      expect(layout.slots).toHaveLength(a);
      assertValidSlots(layout.slots);
    }
  });

  it('L4 全部十格框组合（10 + 1..9）热区 ≥ 140×140、位于安全区且相邻净间距 ≥ 40px', () => {
    for (let n = 1; n <= 9; n++) {
      const layout = computeTenFrameLayout(10, n);
      expect(layout.topSlots).toHaveLength(10);
      expect(layout.bottomSlots).toHaveLength(n);
      assertValidSlots(layout.slots);
    }
  });
});
