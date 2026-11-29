import type { ThemeConfig } from './types';

export const vehiclesTheme: ThemeConfig = {
  id: 'vehicles',
  name: '汽车',
  background: 'assets/themes/vehicles/bg.png',
  cover: 'assets/themes/vehicles/cover.png',
  mascot: {
    idle: 'assets/themes/vehicles/mascot-idle.png',
    happy: 'assets/themes/vehicles/mascot-happy.png',
    think: 'assets/themes/vehicles/mascot-think.png',
  },
  items: [
    { id: 'item-1', image: 'assets/themes/vehicles/item-1.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.1' },
    { id: 'item-2', image: 'assets/themes/vehicles/item-2.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.2' },
    { id: 'item-3', image: 'assets/themes/vehicles/item-3.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.3' },
    { id: 'item-4', image: 'assets/themes/vehicles/item-4.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.4' },
  ],
  pathTile: 'assets/themes/vehicles/path.png',
  palette: {
    primary: '#F77F00',
    accent: '#3A86FF',
    bg: '#FFF4E5',
  },
  voice: {
    intro: 'nav.theme.vehicles',
    praise: ['praise.vehicles.1', 'praise.vehicles.2', 'praise.vehicles.3'],
  },
  effects: 'vehicles',
};
