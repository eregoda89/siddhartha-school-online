# SIS 4.2.0 – Upgrade Guide (සිංහල)

මෙම branch එකේ SIS 4.2.0 update එක අඩංගු වේ. පවතින Student Records, Marks, Attendance සහ Login Accounts ආරක්ෂා කරගෙන upgrade කිරීම සඳහා පහත අනුපිළිවෙළ අනුගමනය කරන්න.

## 1. Source code ලබාගැනීම

දැනට තිබෙන project folder එකේ PowerShell විවෘත කර:

\`\`\`powershell
git switch fix/sis-4.1.0-chat-export
git pull --ff-only origin fix/sis-4.1.0-chat-export
npm.cmd install
npm.cmd run check
npm.cmd run build
\`\`\`

Desktop test කිරීම සඳහා:

\`\`\`powershell
npm.cmd run desktop:dev
\`\`\`

## 2. Supabase Database migrations

Supabase Dashboard → SQL Editor වෙත ගොස් පහත migrations අනුපිළිවෙළින් run කරන්න:

1. \`supabase/migrations/003_sis_410_chat.sql\`
2. \`supabase/migrations/004_sis_420_notifications_backups.sql\`

003 migration එක දැනටමත් apply කර ඇත්නම් නැවත run කිරීම සාමාන්‍යයෙන් ආරක්ෂිතයි; එහි table/bucket creation statements idempotent ලෙස සකස් කර ඇත.

**Migration 004** මඟින්:
- Staff Notifications table එක.
- Private Cloud Backup History table එක.
- Private SIS Backup Storage bucket එක.

## 3. Supabase Edge Function

\`supabase/functions/school-api/index.ts\` නව version එක deploy කළ යුතුයි.

Repository එකේ \`Deploy Supabase Edge Function\` GitHub Actions workflow එක \`main\` branch එකට merge වූ පසු deploy කිරීම සඳහා සකස් කර ඇත. එයට GitHub Secrets තුළ අවශ්‍ය Supabase credentials තිබිය යුතුයි.

Database migrations දෙක apply කර අවසන් වූ පසුව පමණක් නව Edge Function එක deploy කරන්න.

## 4. SIS 4.2.0 හි ප්‍රධාන වෙනස්කම්

- Mobile Marks සහ Marks Report responsive layout.
- Grades 10–11 සහ 12–13 සඳහා grade-specific subject lists.
- Excel template subject validation, duplicate student ID සහ invalid marks checks.
- Principal Dashboard: Student/Teacher totals, results, attendance සහ performance.
- Subject Analysis UI improvements.
- PowerPoint/PDF student presentation readability improvements.
- Weekly, Monthly සහ Term Attendance summaries.
- Term attendance summaries student profiles වෙත auto-save වීම.
- Student/Teacher custom fields add/edit.
- Leave records add/edit/delete සහ notifications.
- Staff Notifications Center.
- Secure Cloud Backup Center, manual backup, daily manager sign-in backup සහ restore.
- All Students, Selected Class, All Marks සහ Individual Student Report exports.
- All modules සඳහා Excel export සහ document preview/print.
- Mobile WebView popup අවහිර වුවහොත් in-app document preview fallback.
- Academic Years 2026–2100 සහ 3-term calendar configuration.
- Existing Staff Chat module සහ private attachment access.

## 5. Backup සහ Auto Update සටහන්

- Daily automatic cloud backup එක Principal/Admin පළමු වරට sign in වන විට trigger වේ. Server-side scheduled backup (app එක වසා තිබියදීත් ක්‍රියාත්මක වන cron schedule) වෙනම Supabase Cron configuration එකක් අවශ්‍ය කරයි.
- Backup files private storage තුළ ගබඩා වේ. Restore කිරීමේදී school academic data restore වේ; login accounts/passwords overwrite නොවේ. Newer leave/chat records delete නොකර backup records add/update කරයි.
- Windows Desktop auto-update GitHub Releases හරහා ක්‍රියාත්මක වේ.
- macOS automatic update සඳහා Developer ID signing සහ notarization තවමත් අවශ්‍යයි.
- Android/iOS update සඳහා store distribution හෝ native live-update configuration අවශ්‍ය වේ.

## 6. අවසාන පරීක්ෂණ ලැයිස්තුව

- [ ] Grade 10, 11, 12, 13 subject dropdown සහ Excel template.
- [ ] Phone screen එකෙන් marks සහ marks report.
- [ ] Principal Dashboard totals සහ charts.
- [ ] Subject Analysis.
- [ ] Student presentation PDF preview සහ PowerPoint download.
- [ ] Attendance weekly/monthly/term summary.
- [ ] Student profile එකේ term attendance percentage.
- [ ] Student සහ Teacher custom fields add/edit.
- [ ] Leave application notification සහ Principal decision notification.
- [ ] Staff chat groups සහ attachment access.
- [ ] All Students / Selected Class / All Marks / Individual Student downloads.
- [ ] Backup create, download සහ restore.
- [ ] PWA/Desktop/Android update flow.

**වැදගත්:** GitHub Actions project verification pass වීම source-level tests, Edge Function type-check සහ native bridge build පරීක්ෂා කිරීමයි. එය Supabase migration deploy කිරීමක්, live database testing එකක් හෝ Android/Windows/macOS release binary compile කිරීමක් නොවේ. Production deployment එකට පෙර ඉහත Supabase steps සහ device tests අනිවාර්යයෙන් සිදු කරන්න.
