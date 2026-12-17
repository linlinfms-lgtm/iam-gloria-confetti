/**
 * 重新生成 Android 图标 / 启动图（结果已提交在 android/ 里，平时不需要跑）。
 *   npm run android:assets
 *
 * 注意：@capacitor/assets 3.x/4.x 生成的 adaptive-icon XML 会给「背景层」也套上
 * 16.7% 的 inset，导致渐变背景只剩中间一块、四周透明（桌面上出现白边/黑边）。
 * 这里在生成后把背景层改成整张铺满，前景层保留 inset 让 G.E.M. 爱心居中在安全区内。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'node_modules', '@capacitor', 'assets', 'bin', 'capacitor-assets');

if (!existsSync(join(root, 'android'))) {
  throw new Error('[android:assets] 找不到 android/ 目录，请先运行 npx cap add android（并提交该目录）');
}

execFileSync(
  process.execPath,
  [
    cli,
    'generate',
    '--android',
    '--iconBackgroundColor',
    '#2575FF',
    '--iconBackgroundColorDark',
    '#0B1020',
    '--splashBackgroundColor',
    '#F3F6FC',
    '--splashBackgroundColorDark',
    '#0B1020',
  ],
  { cwd: root, stdio: 'inherit' }
);

const xmlDir = join(root, 'android', 'app', 'src', 'main', 'res', 'mipmap-anydpi-v26');
const insetBackground = /<background>\s*<inset\s+android:drawable="@mipmap\/ic_launcher_background"\s+android:inset="[^"]+"\s*\/>\s*<\/background>/;

for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  const file = join(xmlDir, name);
  const before = readFileSync(file, 'utf8');
  const after = before.replace(insetBackground, '<background android:drawable="@mipmap/ic_launcher_background" />');
  if (after === before) {
    console.warn(`[android:assets] ${name} 中未找到预期的背景 inset，未做修改`);
  } else {
    writeFileSync(file, after, 'utf8');
    console.log(`[android:assets] 已修正 ${name}：背景层改为整张铺满`);
  }
}
