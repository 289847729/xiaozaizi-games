import type { ThemeConfig } from './types';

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
    { id: 'item-1', image: 'assets/themes/dinosaurs/item-1.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.1' },
    { id: 'item-2', image: 'assets/themes/dinosaurs/item-2.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.2' },
    { id: 'item-3', image: 'assets/themes/dinosaurs/item-3.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.3' },
    { id: 'item-4', image: 'assets/themes/dinosaurs/item-4.png', measureWord: '只', nameAudio: 'theme.dinosaurs.item.4' },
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
};
