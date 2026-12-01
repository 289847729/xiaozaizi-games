import type { ThemeConfig } from './types';

export const ultramanTheme: ThemeConfig = {
  id: 'ultraman',
  name: '奥特曼',
  private: true,
  background: 'assets/private/ultraman/bg.png',
  cover: 'assets/private/ultraman/cover.png',
  mascot: {
    idle: 'assets/private/ultraman/mascot-idle.png',
    happy: 'assets/private/ultraman/mascot-happy.png',
    think: 'assets/private/ultraman/mascot-think.png',
  },
  items: [
    { id: 'item-1', image: 'assets/private/ultraman/item-1.png', measureWord: '个', nameAudio: 'theme.ultraman.item.1' },
    { id: 'item-2', image: 'assets/private/ultraman/item-2.png', measureWord: '个', nameAudio: 'theme.ultraman.item.2' },
    { id: 'item-3', image: 'assets/private/ultraman/item-3.png', measureWord: '个', nameAudio: 'theme.ultraman.item.3' },
    { id: 'item-4', image: 'assets/private/ultraman/item-4.png', measureWord: '个', nameAudio: 'theme.ultraman.item.4' },
  ],
  pathTile: 'assets/private/ultraman/path.png',
  palette: {
    primary: '#E63946',
    accent: '#4CC9F0',
    bg: '#FFF0F3',
  },
  voice: {
    intro: 'nav.theme.ultraman',
    praise: ['praise.ultraman.1', 'praise.ultraman.2', 'praise.ultraman.3'],
  },
  effects: 'ultraman',
  map: { title: '光之国' },
};
