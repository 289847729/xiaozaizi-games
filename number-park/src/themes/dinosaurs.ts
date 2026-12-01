import type { ThemeConfig } from './types';

/** M6：素材来源见 public/assets/CREDITS.md；语音见 tools/build_manifest.mjs 的 THEME_VOICES。 */
export const dinosaursTheme: ThemeConfig = {
  id: 'dinosaurs',
  name: '恐龙',
  background: 'assets/themes/dinosaurs/bg.png',
  cover: 'assets/themes/dinosaurs/cover.png',
  mascot: {
    idle: 'assets/themes/dinosaurs/mascot-idle.png',
    happy: 'assets/themes/dinosaurs/mascot-happy.png',
    think: 'assets/themes/dinosaurs/mascot-think.png',
  },
  items: [
    { id: 'triceratops', image: 'assets/themes/dinosaurs/triceratops.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.triceratops', label: '三角龙' },
    { id: 'stegosaurus', image: 'assets/themes/dinosaurs/stegosaurus.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.stegosaurus', label: '剑龙' },
    { id: 'brontosaurus', image: 'assets/themes/dinosaurs/brontosaurus.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.brontosaurus', label: '雷龙' },
    { id: 'ankylosaurus', image: 'assets/themes/dinosaurs/ankylosaurus.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.ankylosaurus', label: '甲龙' },
  ],
  pathTile: 'assets/themes/dinosaurs/path.png',
  palette: {
    primary: '#52B788',
    accent: '#FFB74D',
    bg: '#E8F8EE',
  },
  voice: {
    intro: 'nav.theme.dinosaurs',
    praise: ['praise.dinosaurs.1', 'praise.dinosaurs.2', 'praise.dinosaurs.3'],
  },
  effects: 'dinosaurs',
  map: { title: '恐龙谷' },
};
