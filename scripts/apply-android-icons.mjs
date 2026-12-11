import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const source = resolve('android-resources');
const target = resolve('android/app/src/main/res');
if (!existsSync(source)) throw new Error('Missing android-resources.');
if (!existsSync(target)) throw new Error('Android project has not been generated yet.');
for (const entry of ['mipmap-mdpi','mipmap-hdpi','mipmap-xhdpi','mipmap-xxhdpi','mipmap-xxxhdpi','mipmap-anydpi-v26','values']) {
  const from = join(source, entry);
  const to = join(target, entry);
  if (!existsSync(from)) throw new Error(`Missing Android icon resource folder: ${entry}`);
  mkdirSync(to, { recursive: true });
  for (const file of readdirSync(from)) copyFileSync(join(from, file), join(to, file));
}
const strings = join(target, 'values', 'strings.xml');
if (existsSync(strings)) {
  const current = readFileSync(strings, 'utf8');
  const updated = current.replace(/(<string\s+name="app_name">)[\s\S]*?(<\/string>)/, '$1Siddhartha Information System$2');
  writeFileSync(strings, updated);
}
console.log('Siddhartha school launcher icons applied.');
