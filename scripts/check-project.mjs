import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const required = [
  'www/index.html', 'www/manifest.webmanifest', 'www/service-worker.js',
  'www/cloud-config.js', 'www/app.js', 'www/online.js', 'www/v3.js',
  'www/sis-v4.js', 'www/sis-v4.css', 'www/sis-chat.js', 'www/sis-analytics-core.js', 'www/sis-analytics.js', 'www/sis-backup.js', 'www/sis-export.js', 'www/native-bridge.js', 'www/icons/app-icon-1024.png',
  'src/native-bridge.js', 'supabase/migrations/001_online_school.sql',
  'supabase/migrations/002_sis_v4.sql', 'supabase/migrations/003_sis_410_chat.sql', 'supabase/migrations/005_sis_staff_categories.sql', 'supabase/migrations/004_sis_420_notifications_backups.sql', 'supabase/functions/school-api/index.ts', 'supabase/functions/_shared/term-lock-core.mjs', 'supabase/functions/_shared/leave-core.mjs',
  'desktop/main.cjs', 'desktop/preload.cjs', 'scripts/test-export.mjs', 'scripts/test-chat.mjs', 'scripts/test-backup.mjs', 'scripts/test-academic.mjs', 'scripts/test-analytics.mjs', 'scripts/test-leave.mjs', 'scripts/create-macos-icon.sh',
  'scripts/apply-ios-icons.sh', 'scripts/configure-android-signing.mjs',
  '.github/workflows/android-apk.yml', '.github/workflows/release.yml',
  '.github/workflows/github-pages.yml', '.github/workflows/desktop-build.yml',
  '.github/workflows/ios-simulator-build.yml', 'build/icon.ico'
];
const missing = required.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error('Missing required project files:\n' + missing.map(x => ` - ${x}`).join('\n'));
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'www/manifest.webmanifest'), 'utf8'));
const cloud = fs.readFileSync(path.join(root, 'www/cloud-config.js'), 'utf8');
const checks = [
  [pkg.version.startsWith('4.'), 'package version must remain in SIS V4 series'],
  [pkg.dependencies?.['@capacitor/ios'], '@capacitor/ios dependency is required'],
  [pkg.dependencies?.['@capawesome/capacitor-app-update'], 'Capacitor App Update plugin is required'],
  [pkg.dependencies?.['@capawesome/capacitor-live-update'], 'Capacitor Live Update plugin is required'],
  [pkg.devDependencies?.electron, 'Electron dependency is required'],
  [pkg.devDependencies?.['electron-builder'], 'electron-builder dependency is required'],
  [pkg.dependencies?.['electron-updater'], 'electron-updater dependency is required'],
  [/autoUpdater\.checkForUpdates\(\)/.test(fs.readFileSync(path.join(root, 'desktop/main.cjs'), 'utf8')), 'Windows desktop auto-update check is required'],
  [/sis:update-check/.test(fs.readFileSync(path.join(root, 'desktop/main.cjs'), 'utf8')), 'Windows manual update check bridge is required'],
  [/AppUpdate/.test(fs.readFileSync(path.join(root, 'src/native-bridge.js'), 'utf8')), 'Android/iOS store update plugin must be registered'],
  [/LiveUpdate/.test(fs.readFileSync(path.join(root, 'src/native-bridge.js'), 'utf8')), 'Android/iOS live update plugin must be registered'],
  [/sisCheckForUpdates/.test(fs.readFileSync(path.join(root, 'www/app.js'), 'utf8')), 'In-app Update Center is required'],
  [pkg.main === 'desktop/main.cjs', 'Electron main entry must be desktop/main.cjs'],
  [cap.appId === 'lk.school.siddhartha.online', 'Capacitor appId must remain unchanged'],
  [manifest.display === 'standalone', 'PWA must remain installable in standalone mode'],
  [/supabasePublishableKey\s*:\s*["']sb_publishable_/.test(cloud), 'A public Supabase publishable key must be configured'],
  [!/sb_secret_|service_role/i.test(cloud), 'Secret/service-role key must not be in cloud-config.js']
];
const failed = checks.filter(([ok]) => !ok);
if (failed.length) {
  console.error('Project checks failed:\n' + failed.map(([, message]) => ` - ${message}`).join('\n'));
  process.exit(1);
}

const syntaxFiles = [
  'desktop/main.cjs', 'desktop/preload.cjs', 'scripts/configure-android-signing.mjs', 'www/app.js', 'www/analytics.js',
  'www/online.js', 'www/v3.js', 'www/sis-v4.js', 'www/sis-chat.js', 'www/sis-analytics-core.js', 'www/sis-analytics.js', 'supabase/functions/_shared/term-lock-core.mjs', 'supabase/functions/_shared/leave-core.mjs', 'www/sis-backup.js', 'www/sis-export.js', 'www/service-worker.js'
];
for (const file of syntaxFiles) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  if (result.status !== 0) {
    console.error(`Syntax check failed: ${file}\n${result.stderr || result.stdout}`);
    process.exit(result.status || 1);
  }
}

const exportTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-export.mjs')], { encoding: 'utf8' });
if (exportTest.status !== 0) {
  console.error(`Export tests failed:\n${exportTest.stderr || exportTest.stdout}`);
  process.exit(exportTest.status || 1);
}
console.log(exportTest.stdout.trim());
const chatTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-chat.mjs')], { encoding: 'utf8' });
if (chatTest.status !== 0) {
  console.error(`Chat tests failed:\n${chatTest.stderr || chatTest.stdout}`);
  process.exit(chatTest.status || 1);
}
console.log(chatTest.stdout.trim());
const analyticsTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-analytics.mjs')], { encoding: 'utf8' });
if (analyticsTest.status !== 0) { console.error(`Analytics tests failed:\n${analyticsTest.stderr || analyticsTest.stdout}`); process.exit(analyticsTest.status || 1); }
console.log(analyticsTest.stdout.trim());
const leaveTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-leave.mjs')], { encoding: 'utf8' });
if (leaveTest.status !== 0) { console.error(`Leave tests failed:\n${leaveTest.stderr || leaveTest.stdout}`); process.exit(leaveTest.status || 1); }
console.log(leaveTest.stdout.trim());
const backupTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-backup.mjs')], { encoding: 'utf8' });
if (backupTest.status !== 0) { console.error(`Backup tests failed:\n${backupTest.stderr || backupTest.stdout}`); process.exit(backupTest.status || 1); }
console.log(backupTest.stdout.trim());
const academicTest = spawnSync(process.execPath, [path.join(root, 'scripts/test-academic.mjs')], { encoding: 'utf8' });
if (academicTest.status !== 0) { console.error(`Academic tests failed:\n${academicTest.stderr || academicTest.stdout}`); process.exit(academicTest.status || 1); }
console.log(academicTest.stdout.trim());
console.log(`SIS ${pkg.version} cross-platform project checks passed.`);
console.log('This check does not compile Windows, macOS, iOS or Android binaries, deploy Supabase, or submit apps to stores.');
