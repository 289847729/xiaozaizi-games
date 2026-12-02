import type { ThemeConfig } from './types';

/** M6：素材来源见 public/assets/CREDITS.md；语音见 tools/build_manifest.mjs 的 THEME_VOICES。 */
export const spaceTheme: ThemeConfig = {
  id: 'space',
  name: '太空',
  background: 'assets/themes/space/bg.png',
  cover: 'assets/themes/space/cover.png',
  mascot: {
    idle: 'assets/themes/space/mascot-idle.png',
    happy: 'assets/themes/space/mascot-happy.png',
    think: 'assets/themes/space/mascot-think.png',
  },
  items: [
    { id: 'rocket', image: 'assets/themes/space/rocket.png', measureWord: '艘', nameAudio: 'theme.space.item.rocket', label: '火箭' },
    { id: 'star', image: 'assets/themes/space/star.png', measureWord: '颗', nameAudio: 'theme.space.item.star', label: '星星' },
    { id: 'saturn', image: 'assets/themes/space/saturn.png', measureWord: '颗', nameAudio: 'theme.space.item.saturn', label: '土星' },
    { id: 'moon', image: 'assets/themes/space/moon.png', measureWord: '个', nameAudio: 'theme.space.item.moon', label: '月亮' },
  ],
  pathTile: 'assets/themes/space/path.png',
  palette: {
    primary: '#7C3AED',
    accent: '#FACC15',
    bg: '#EDE9FE',
  },
  voice: {
    intro: 'nav.theme.space',
    praise: ['praise.space.1', 'praise.space.2', 'praise.space.3'],
  },
  effects: 'space',
  map: { title: '太空站' },
  sequenceLane: 'sky',
  // v2.9（M6.1）：主角是卡通宇航员，只有一张图，三种状态用动画区分
  mascotMotion: true,
};
