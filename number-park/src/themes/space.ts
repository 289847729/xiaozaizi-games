import type { ThemeConfig } from './types';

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
    { id: 'item-1', image: 'assets/themes/space/item-1.png', measureWord: '颗', nameAudio: 'theme.space.item.1' },
    { id: 'item-2', image: 'assets/themes/space/item-2.png', measureWord: '颗', nameAudio: 'theme.space.item.2' },
    { id: 'item-3', image: 'assets/themes/space/item-3.png', measureWord: '颗', nameAudio: 'theme.space.item.3' },
    { id: 'item-4', image: 'assets/themes/space/item-4.png', measureWord: '颗', nameAudio: 'theme.space.item.4' },
  ],
  pathTile: 'assets/themes/space/path.png',
  palette: {
    primary: '#5C6BC0',
    accent: '#FFD54F',
    bg: '#E8EDFF',
  },
  voice: {
    intro: 'nav.theme.space',
    praise: ['praise.space.1', 'praise.space.2', 'praise.space.3'],
  },
  effects: 'space',
};
