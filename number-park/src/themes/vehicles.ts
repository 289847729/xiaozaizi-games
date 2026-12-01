import type { ThemeConfig } from './types';

/** M6：素材来源见 public/assets/CREDITS.md；语音见 tools/build_manifest.mjs 的 THEME_VOICES。 */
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
    { id: 'taxi', image: 'assets/themes/vehicles/taxi.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.taxi', label: '出租车' },
    { id: 'police', image: 'assets/themes/vehicles/police.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.police', label: '警车' },
    { id: 'ambulance', image: 'assets/themes/vehicles/ambulance.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.ambulance', label: '救护车' },
    { id: 'firetruck', image: 'assets/themes/vehicles/firetruck.png', measureWord: '辆', nameAudio: 'theme.vehicles.item.firetruck', label: '消防车' },
  ],
  pathTile: 'assets/themes/vehicles/path.png',
  palette: {
    primary: '#EF4444',
    accent: '#3B82F6',
    bg: '#FEF2F2',
  },
  voice: {
    intro: 'nav.theme.vehicles',
    praise: ['praise.vehicles.1', 'praise.vehicles.2', 'praise.vehicles.3'],
  },
  effects: 'vehicles',
  map: { title: '赛车场' },
  // 主角是一辆小汽车，三种状态同一张图，用动画区分（v2.7，用户确认）
  mascotMotion: true,
  sequenceLane: 'road',
};
