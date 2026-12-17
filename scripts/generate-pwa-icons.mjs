/**
 * 从 assets/icon-only.png（1024×1024 渐变底 + 白色 G.E.M. 爱心）生成 PWA 用的图标。
 * 输出到 assets/pwa/，结果直接提交进仓库；只有更换源图标时才需要重新运行：
 *   npm run pwa:icons
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'assets', 'icon-only.png');
const outDir = join(root, 'assets', 'pwa');

mkdirSync(outDir, { recursive: true });

const outputs = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

for (const { file, size } of outputs) {
  await sharp(source)
    .resize(size, size, { fit: 'cover' })
    .flatten({ background: '#5B6BFF' }) // iOS 会把透明区域填黑，这里先补上同色系底色
    .png({ compressionLevel: 9 })
    .toFile(join(outDir, file));
  console.log(`[pwa-icons] 生成 assets/pwa/${file} (${size}×${size})`);
}
