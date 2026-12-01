import { describe, expect, it, vi } from 'vitest';
import { ThemeRegistry } from '../src/core/ThemeRegistry';
import { ALL_THEMES } from '../src/themes';

describe('ThemeRegistry', () => {
  it('hides private ultraman theme when required files are missing and logs info without throwing', () => {
    const info = vi.fn();
    const warn = vi.fn();

    const registry = new ThemeRegistry(
      ALL_THEMES,
      {
        presentFiles: [],
        missingFiles: ['bg.png', 'cover.png'],
        itemsMap: {},
      },
      { info, warn },
    );

    const availableIds = registry.getAvailableThemes().map((t) => t.id);
    // M6：4 个开源主题都已上线；奥特曼缺素材时自动隐藏
    expect(availableIds).toEqual(['animals', 'dinosaurs', 'vehicles', 'space']);
    expect(registry.isAvailable('ultraman')).toBe(false);
    expect(registry.getMissingFiles('ultraman')).toEqual(['bg.png', 'cover.png']);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('已自动隐藏'));
    expect(warn).not.toHaveBeenCalled();
  });

  it('lists unfinished themes as hidden when ENABLED_THEMES excludes them', () => {
    const registry = new ThemeRegistry(
      ALL_THEMES,
      { presentFiles: [], missingFiles: ['bg.png'], itemsMap: {} },
      { info: vi.fn(), warn: vi.fn() },
      ['animals', 'space'],
    );
    expect(registry.getAvailableThemes().map((t) => t.id)).toEqual(['animals', 'space']);
    expect(registry.getAllThemes().map((t) => t.id)).toHaveLength(5);
  });

  it('enables ultraman theme and merges items.json labels when all files exist', () => {
    const info = vi.fn();
    const warn = vi.fn();

    const registry = new ThemeRegistry(
      ALL_THEMES,
      {
        presentFiles: [
          'bg.png',
          'mascot-idle.png',
          'mascot-happy.png',
          'mascot-think.png',
          'item-1.png',
          'item-2.png',
          'item-3.png',
          'item-4.png',
          'items.json',
          'path.png',
          'cover.png',
        ],
        missingFiles: [],
        itemsMap: { 'item-1': '迪迦奥特曼', 'item-3': '哥莫拉' },
      },
      { info, warn },
    );

    expect(registry.isAvailable('ultraman')).toBe(true);
    const ultraman = registry.getTheme('ultraman');
    expect(ultraman?.items[0].label).toBe('迪迦奥特曼');
    expect(ultraman?.items[2].label).toBe('哥莫拉');
    expect(registry.getMissingFiles('ultraman')).toEqual([]);
  });
});
