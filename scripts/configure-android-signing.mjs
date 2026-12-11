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
const versionCode = Number(process.env.ANDROID_VERSION_CODE);

if (!keystorePath || !fs.existsSync(keystorePath)) fail('ANDROID_KEYSTORE_PATH is missing or the keystore file does not exist.');
if (!storePassword || !keyAlias || !keyPassword) fail('One or more Android signing secrets are missing.');
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  fail('ANDROID_VERSION_CODE must be an integer between 1 and 2100000000.');
}
if (!fs.existsSync(gradleFile)) fail(`Gradle file not found: ${gradleFile}`);

const pkg = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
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

const signingBlock =
function upsertGradleProperty(body, name, value) {
  const pattern = new RegExp(
    `^[\\t ]*${name}\\b[^\\r\\n]*`,
    'm'
  );

  const replacement = `            ${name} ${value}`;

  if (pattern.test(body)) {
    return body.replace(pattern, replacement);
  }

  return `${body.replace(/[\\t ]*$/, '')}\n${replacement}\n`;
}

const signingConfigs = findBlock(
  androidBody,
  /\bsigningConfigs\s*\{/m
);

if (!signingConfigs) {
  const signingBlock = `
    signingConfigs {
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
    }
`;

  const existingBuildTypes = findBlock(
    androidBody,
    /\bbuildTypes\s*\{/m
  );

  const insertAt = existingBuildTypes
    ? existingBuildTypes.start
    : androidBody.length;

  androidBody =
    androidBody.slice(0, insertAt) +
    signingBlock +
    androidBody.slice(insertAt);

} else {
  let signingBody = androidBody.slice(
    signingConfigs.open + 1,
    signingConfigs.close
  );

  const releaseSigning = findBlock(
    signingBody,
    /\brelease\s*\{/m
  );

  if (!releaseSigning) {
    signingBody += `
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
`;
  } else {
    let releaseBody = signingBody.slice(
      releaseSigning.open + 1,
      releaseSigning.close
    );

    releaseBody = upsertGradleProperty(
      releaseBody,
      'storeFile',
      "file(System.getenv('ANDROID_KEYSTORE_PATH'))"
    );

    releaseBody = upsertGradleProperty(
      releaseBody,
      'storePassword',
      "System.getenv('ANDROID_KEYSTORE_PASSWORD')"
    );

    releaseBody = upsertGradleProperty(
      releaseBody,
      'keyAlias',
      "System.getenv('ANDROID_KEY_ALIAS')"
    );

    releaseBody = upsertGradleProperty(
      releaseBody,
      'keyPassword',
      "System.getenv('ANDROID_KEY_PASSWORD')"
    );

    signingBody =
      signingBody.slice(0, releaseSigning.open + 1) +
      releaseBody +
      signingBody.slice(releaseSigning.close);
  }

  androidBody =
    androidBody.slice(0, signingConfigs.open + 1) +
    signingBody +
    androidBody.slice(signingConfigs.close);
}

let buildTypes = findBlock(
  androidBody,
  /\bbuildTypes\s*\{/m
);

if (!buildTypes) {
  androidBody += `
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
`;
} else {
  let buildTypesBody = androidBody.slice(
    buildTypes.open + 1,
    buildTypes.close
  );

  let releaseBlock = findBlock(
    buildTypesBody,
    /\brelease\s*\{/m
  );

  if (!releaseBlock) {
    buildTypesBody += `
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
`;
  } else {
    let releaseBody = buildTypesBody.slice(
      releaseBlock.open + 1,
      releaseBlock.close
    );

    const signingConfigPattern =
      /^[\t ]*signingConfig\b[^\r\n]*$/m;

    if (signingConfigPattern.test(releaseBody)) {
      releaseBody = releaseBody.replace(
        signingConfigPattern,
        '            signingConfig signingConfigs.release'
      );
    } else {
      releaseBody =
        '\n            signingConfig signingConfigs.release' +
        releaseBody;
    }

    buildTypesBody =
      buildTypesBody.slice(0, releaseBlock.open + 1) +
      releaseBody +
      buildTypesBody.slice(releaseBlock.close);
  }

  androidBody =
    androidBody.slice(0, buildTypes.open + 1) +
    buildTypesBody +
    androidBody.slice(buildTypes.close);
}

source = source.slice(0, androidBlock.open + 1) + androidBody + source.slice(androidBlock.close);
fs.writeFileSync(gradleFile, source, 'utf8');
console.log(`Configured Android release signing: versionName=${pkg.version}, versionCode=${versionCode}, alias=${keyAlias}`);
console.log('The keystore and passwords were read from environment variables; no secret values were written to the project.');
