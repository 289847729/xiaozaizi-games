import type { ThemeConfig } from './types';

export const animalsTheme: ThemeConfig = {
  id: 'animals',
  name: '小动物',
  background: 'assets/themes/animals/bg.png',
  cover: 'assets/themes/animals/cover.png',
  mascot: {
    idle: 'assets/themes/animals/mascot-idle.png',
    happy: 'assets/themes/animals/mascot-happy.png',
    think: 'assets/themes/animals/mascot-think.png',
  },
  items: [
    { id: 'rabbit', image: 'assets/themes/animals/rabbit.png', measureWord: '只', nameAudio: 'theme.animals.item.rabbit', label: '小兔' },
    { id: 'dog', image: 'assets/themes/animals/dog.png', measureWord: '只', nameAudio: 'theme.animals.item.dog', label: '小狗' },
    { id: 'chick', image: 'assets/themes/animals/chick.png', measureWord: '只', nameAudio: 'theme.animals.item.chick', label: '小鸡' },
    { id: 'frog', image: 'assets/themes/animals/frog.png', measureWord: '只', nameAudio: 'theme.animals.item.frog', label: '青蛙' },
    { id: 'pig', image: 'assets/themes/animals/pig.png', measureWord: '只', nameAudio: 'theme.animals.item.pig', label: '小猪' },
    { id: 'duck', image: 'assets/themes/animals/duck.png', measureWord: '只', nameAudio: 'theme.animals.item.duck', label: '小鸭' },
  ],
  pathTile: 'assets/themes/animals/path.png',
  palette: {
    primary: '#FF8C42',
    accent: '#4CAF50',
    bg: '#E8F7FF',
  },
  voice: {
    intro: 'nav.theme.animals',
    praise: ['praise.animals.1', 'praise.animals.2', 'praise.animals.3'],
  },
  effects: 'animals',
  map: { title: '动物园', decor: 'zoo' },
};
