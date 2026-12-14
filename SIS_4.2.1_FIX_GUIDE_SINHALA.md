# SIS 4.2.1 – දෝෂ නිවැරදි කිරීම් සහ පරීක්ෂණ මාර්ගෝපදේශය

මෙම patch එක SIS 4.2.0 හි හඳුනාගත් Account Form, Principal Dashboard, Student Presentation, Term Lock සහ Staff Chat ගැටලු නිවැරදි කරයි.

## 1. නව Source Code ලබාගැනීම

Project folder එකේ PowerShell විවෘත කර:

\`\`\`powershell
git switch fix/sis-4.1.0-chat-export
git pull --ff-only origin fix/sis-4.1.0-chat-export
npm.cmd install
npm.cmd run check
npm.cmd run build
\`\`\`

## 2. Android / Desktop පරීක්ෂණය

Android:

\`\`\`powershell
npm.cmd run android:sync
npm.cmd run android:open
\`\`\`

Desktop:

\`\`\`powershell
npm.cmd run desktop:dev
\`\`\`

## 3. නිවැරදි කළ දේ

- Staff Account Form එක සැබෑ submit form එකක් ලෙස සකස් කර ඇත.
- Notification polling එකෙන් සම්පූර්ණ පිටුව නැවත render කිරීම නවතා ඇත; Account Form draft එක re-render එකකදී ආරක්ෂා වේ.
- Principal Dashboard එකේ Student, Teacher, Support Staff සහ Class totals, Term Results, Attendance සහ Class-wise table එක ඇත.
- Student Presentation එකේ Subject, Term 1, Term 2, Term 3 සහ Average columns සහිත table එකක් ඇත. HTML/PDF preview සහ PowerPoint export දෙකම table layout භාවිතා කරයි.
- Term Lock දැන් එක් එක් පන්තියේ \`g.locks[term]\` අගය සකසයි. Unlock කිරීමේදී එම lock flag ඉවත් කරයි.
- Term Lock කිරීමට පෙර Academic Calendar හි නිල Term Start/End dates සකස් කළ යුතුය.
- Server-side save එකේදී locked term marks, attendance, saved attendance summaries සහ term notes වෙනස් කිරීමට ඉඩ නොදේ.
- Staff Chat සඳහා backend Health Check එකක් ඇත. එය staff account, messages table, read receipts table සහ private attachment bucket පරීක්ෂා කරයි.

## 4. Supabase Setup – Staff Chat / Notifications / Backup

Supabase Dashboard → SQL Editor වෙත ගොස් apply කර නොමැති migrations පමණක් අනුපිළිවෙළට run කරන්න:

1. \`003_sis_410_chat.sql\` – Staff Chat tables සහ private attachment bucket.
2. \`004_sis_420_notifications_backups.sql\` – Notifications සහ cloud backup tables/bucket.

ඉන්පසු නව \`supabase/functions/school-api/index.ts\` Edge Function එක Deploy කරන්න. Supabase CLI project එකට link කර ඇත්නම්:

\`\`\`powershell
supabase functions deploy school-api
\`\`\`

Migration එකක් දැනටමත් apply කර ඇත්නම් එය නැවත run නොකරන්න. Database migration සහ Edge Function deployment දෙකම අවසන් වූ පසුව Staff Chat පරීක්ෂා කරන්න.

## 5. App එක තුළ පරීක්ෂා කිරීම

### Staff Accounts
- Accounts tab එක විවෘත කරන්න.
- Username, Temporary Password, Full Name සහ Role ඇතුළත් කරන්න.
- Class Teacher නම් අවම වශයෙන් එක් Class එකක් තෝරන්න.
- Create / Update Account කරන්න.
- Staff Directory එකේ අලුත් account එක පෙන්විය යුතුය.

### Principal Dashboard
- Student count, Teacher count, Other Staff count සහ Classes count බලන්න.
- Term Results සහ Class-wise Summary වගුව පරීක්ෂා කරන්න.
- Print dashboard පරීක්ෂා කරන්න.

### Student Presentation
- Class සහ Term තෝරන්න.
- Presentations tab එකෙන් Individual Student Presentation විවෘත කරන්න.
- Subject marks table එක පරීක්ෂා කරන්න.
- PDF Preview/Print සහ PowerPoint Download දෙකම පරීක්ෂා කරන්න.

### Term Lock
- Academic Calendar වෙත යන්න.
- Terms තුනේම නිල Start/End dates ඇතුළත් කර Save කරන්න.
- Close Current Term & Lock තෝරන්න.
- වෙනත් Class එකකට ගොස් එම Term එකේ Marks/Attendance වෙනස් කිරීමට උත්සාහ කරන්න; එය අවහිර විය යුතුය.
- Unlock Term භාවිතා කරන විට හේතුව ඇතුළත් කරන්න.
- Term Lock / Unlock History පරීක්ෂා කරන්න.

### Staff Chat
- Staff Chat tab එක විවෘත කරන්න.
- Check connection / Retry ඔබන්න.
- Active staff account, Messages table, Read receipts table සහ Private attachment bucket යන පරීක්ෂණ හතරේ ප්‍රතිඵල බලන්න.
- Missing database tables නම් migration 003 apply කරන්න.
- Edge Function පැරණි නම් නව school-api deploy කරන්න.
- සියලු checks Ready වූ පසුව message එකක් යවා වෙනත් Staff account එකකින් ලැබෙන බව පරීක්ෂා කරන්න.

## 6. Release සීමාව

\`npm run check\` සහ GitHub Actions සමත් වීම Source-level verification පමණි. එය live Supabase deployment, real Android/Windows UI testing හෝ Store release එකක් නොවේ. මේ පරීක්ෂණ සියල්ල අවසන් වන තුරු Production release හෝ Store upload නොකරන්න.
