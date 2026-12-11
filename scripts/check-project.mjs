import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const required = [
  'www/index.html', 'www/app.js', 'www/online.js', 'www/sis-v4.js', 'www/sis-v4.css', 'www/sis-logo.png', 'www/cloud-config.js',
  'supabase/migrations/001_online_school.sql', 'supabase/migrations/002_sis_v4.sql', 'supabase/functions/school-api/index.ts',
  '.github/workflows/github-pages.yml', '.github/workflows/android-apk.yml'
];
const missing = required.filter((f) => !existsSync(resolve(f)));
if (missing.length) {
  console.error('Missing required project files:', missing.join(', '));
  process.exit(1);
}
const config = readFileSync('www/cloud-config.js', 'utf8');
if (!config.includes('https://ufhysirwmtglbtrwokwm.supabase.co')) throw new Error('Supabase Project URL is not configured.');
if (!config.includes('sb_publishable_')) throw new Error('Supabase publishable key is not configured.');
if (/sb_secret_|service_role/i.test(config)) throw new Error('A secret key appears in the browser config. Remove it immediately.');
const edge = readFileSync('supabase/functions/school-api/index.ts', 'utf8');
for (const marker of ['SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY', "action === 'load'", "action === 'save'"]) {
  if (!edge.includes(marker)) throw new Error(`Edge Function check failed: ${marker}`);
}
console.log('SIS V4.0 project structure, public configuration and feature markers passed.');
console.log('This check does not deploy the Edge Function or compile the Android APK.');
