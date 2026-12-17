/**
 * 把“网页版真正需要的文件”同步到 www/，供 Capacitor 打包进 Android App。
 * 根目录仍是给 GitHub Pages 用的站点，www/ 不提交进仓库（由 npm run sync:www 生成）。
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'www');

const rootFiles = [
  'index.html',
  'styles.css',
  'data.js',
  'app.js',
  'app.ico',
  'manifest.webmanifest',
  'sw.js',
];

const assetDirs = ['assets/ribbons', 'assets/pwa'];

for (const file of rootFiles) {
  if (!existsSync(join(root, file))) {
    throw new Error(`[sync-www] 找不到网页资源：${file}`);
  }
}
for (const dir of assetDirs) {
  if (!existsSync(join(root, dir))) {
    throw new Error(`[sync-www] 找不到资源目录：${dir}`);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const file of rootFiles) {
  cpSync(join(root, file), join(outDir, file));
}
for (const dir of assetDirs) {
  cpSync(join(root, dir), join(outDir, dir), { recursive: true });
}

console.log(`[sync-www] 已同步 ${rootFiles.length} 个文件与 ${assetDirs.join('、')} 到 www/`);
