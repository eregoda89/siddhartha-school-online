import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gradleFile = path.join(root, 'android', 'app', 'build.gradle');
const packageFile = path.join(root, 'package.json');

function fail(message) {
  console.error(`Android signing configuration failed: ${message}`);
  process.exit(1);
}

function findMatchingBrace(source, openIndex) {
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (lineComment) {
      if (ch === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === '*' && next === '/') {
        blockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') {
      lineComment = true;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      blockComment = true;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findBlock(source, pattern) {
  const match = pattern.exec(source);
  if (!match) return null;
  const open = source.indexOf('{', match.index);
  if (open < 0) return null;
  const close = findMatchingBrace(source, open);
  if (close < 0) return null;
  const lineStart = source.lastIndexOf('\n', match.index - 1) + 1;
  return { start: lineStart, open, close, end: close + 1 };
}

const keystorePath = process.env.ANDROID_KEYSTORE_PATH;
const storePassword = process.env.ANDROID_KEYSTORE_PASSWORD;
const keyAlias = process.env.ANDROID_KEY_ALIAS;
const keyPassword = process.env.ANDROID_KEY_PASSWORD;

const pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
const versionParts = String(pkg.version).split('-')[0].split('.').map(Number);
if (versionParts.length !== 3 || versionParts.some(value => !Number.isSafeInteger(value) || value < 0 || value > 99)) {
  fail('package.json version must use MAJOR.MINOR.PATCH with each number between 0 and 99.');
}
const derivedVersionCode = versionParts[0] * 10000000 + versionParts[1] * 100000 + versionParts[2] * 1000;
const versionCode = Number(process.env.ANDROID_VERSION_CODE || derivedVersionCode);

if (!keystorePath || !fs.existsSync(keystorePath)) fail('ANDROID_KEYSTORE_PATH is missing or the keystore file does not exist.');
if (!storePassword || !keyAlias || !keyPassword) fail('One or more Android signing secrets are missing.');
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  fail('Derived Android versionCode must be an integer between 1 and 2100000000.');
}
if (!fs.existsSync(gradleFile)) fail(`Gradle file not found: ${gradleFile}`);
let source = fs.readFileSync(gradleFile, 'utf8');
const androidBlock = findBlock(source, /\bandroid\s*\{/m);
if (!androidBlock) fail('Could not locate the android { } block in app/build.gradle.');

let androidBody = source.slice(androidBlock.open + 1, androidBlock.close);
const defaultConfig = findBlock(androidBody, /\bdefaultConfig\s*\{/m);
if (!defaultConfig) fail('Could not locate defaultConfig { } in app/build.gradle.');

let defaultBody = androidBody.slice(defaultConfig.open + 1, defaultConfig.close);
const versionCodeLine = `\n        versionCode ${versionCode}`;
const versionNameLine = `\n        versionName "${pkg.version}"`;
if (/^\s*versionCode\s+.*$/m.test(defaultBody)) {
  defaultBody = defaultBody.replace(/^\s*versionCode\s+.*$/m, `        versionCode ${versionCode}`);
} else {
  defaultBody += versionCodeLine;
}
if (/^\s*versionName\s+.*$/m.test(defaultBody)) {
  defaultBody = defaultBody.replace(/^\s*versionName\s+.*$/m, `        versionName "${pkg.version}"`);
} else {
  defaultBody += versionNameLine;
}
androidBody = androidBody.slice(0, defaultConfig.open + 1) + defaultBody + androidBody.slice(defaultConfig.close);

const signingBlock = `\n    signingConfigs {\n        release {\n            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))\n            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')\n            keyAlias System.getenv('ANDROID_KEY_ALIAS')\n            keyPassword System.getenv('ANDROID_KEY_PASSWORD')\n        }\n    }\n`;
let buildTypes = findBlock(androidBody, /\bbuildTypes\s*\{/m);
if (!/\bsigningConfigs\s*\{/.test(androidBody)) {
  const insertAt = buildTypes ? buildTypes.start : androidBody.length;
  androidBody = androidBody.slice(0, insertAt) + signingBlock + androidBody.slice(insertAt);
}

buildTypes = findBlock(androidBody, /\bbuildTypes\s*\{/m);
if (!buildTypes) {
  androidBody += `\n    buildTypes {\n        release {\n            signingConfig signingConfigs.release\n            minifyEnabled false\n        }\n    }\n`;
} else {
  let buildTypesBody = androidBody.slice(buildTypes.open + 1, buildTypes.close);
  let releaseBlock = findBlock(buildTypesBody, /\brelease\s*\{/m);
  if (!releaseBlock) {
    buildTypesBody += `\n        release {\n            signingConfig signingConfigs.release\n            minifyEnabled false\n        }\n`;
  } else {
    const releaseBody = buildTypesBody.slice(releaseBlock.open + 1, releaseBlock.close);
    if (!/\bsigningConfig\s+signingConfigs\.release/.test(releaseBody)) {
      buildTypesBody = buildTypesBody.slice(0, releaseBlock.open + 1)
        + `\n            signingConfig signingConfigs.release`
        + buildTypesBody.slice(releaseBlock.open + 1);
    }
  }
  androidBody = androidBody.slice(0, buildTypes.open + 1) + buildTypesBody + androidBody.slice(buildTypes.close);
}

source = source.slice(0, androidBlock.open + 1) + androidBody + source.slice(androidBlock.close);
fs.writeFileSync(gradleFile, source, 'utf8');
console.log(`Configured Android release signing: versionName=${pkg.version}, versionCode=${versionCode}, alias=${keyAlias}`);
console.log('The keystore and passwords were read from environment variables; no secret values were written to the project.');
