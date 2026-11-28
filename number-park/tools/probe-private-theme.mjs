import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ULTRAMAN_REQUIRED_FILES = [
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
];

export function probeUltramanAssets() {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const dir = path.join(rootDir, 'public/assets/private/ultraman');
  const presentFiles = [];
  const missingFiles = [];

  for (const name of ULTRAMAN_REQUIRED_FILES) {
    if (fs.existsSync(path.join(dir, name))) {
      presentFiles.push(name);
    } else {
      missingFiles.push(name);
    }
  }

  let itemsMap = {};
  const itemsPath = path.join(dir, 'items.json');
  if (fs.existsSync(itemsPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(itemsPath, 'utf-8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        itemsMap = parsed;
      }
    } catch {
      itemsMap = {};
    }
  }

  return { presentFiles, missingFiles, itemsMap };
}
