import './ui/ui.css';
import Phaser from 'phaser';
import { CAMERA } from './config/balance';
import { COLOR } from './config/theme';
import { GameScene } from './scenes/GameScene';

const pixelRatio = (): number => Math.min(window.devicePixelRatio || 1, CAMERA.maxPixelRatio);

/** The canvas uses real screen pixels, so vector art stays sharp on scaled displays. */
const size = () => {
  const ratio = pixelRatio();
  return { width: Math.round(window.innerWidth * ratio), height: Math.round(window.innerHeight * ratio), zoom: 1 / ratio };
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: COLOR.outside,
  banner: false,
  audio: { noAudio: true },
  render: { antialias: true, powerPreference: 'high-performance' },
  scale: { mode: Phaser.Scale.NONE, ...size() },
  scene: [GameScene],
});

window.addEventListener('resize', () => {
  const { width, height, zoom } = size();
  game.scale.resize(width, height);
  // Must come last: Phaser only refreshes the canvas CSS size at zoom 1 through setZoom.
  game.scale.setZoom(zoom);
});

if (import.meta.env.DEV) Object.assign(window, { __game: game });
