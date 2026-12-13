# SIDDHARTHA INFORMATION SYSTEM – SIS V4.0

මෙය Siddhartha Central College – Ukuwela සඳහා V3.2 Online/Android project එක පදනම් කරගෙන සකස් කළ V4.0 upgrade එකකි. පවතින Marks, Reports, Attendance, Students, Subjects, Presentations, Teacher Tools, Excel upload, backup/restore, PWA සහ Android Capacitor පහසුකම් ආරක්ෂා කර ඇත.

## V4.0 තුළ එකතු කළ දේ

- Siddhartha Information System branding සහ පාසලේ crest logo එක (Login/Header/PWA icon/Android launcher icon).
- Principal, Class Teacher, Teacher සහ Assistant roles.
- සියලු staff users සඳහා පන්ති සියල්ල View Only ලෙස බැලීම.
- Class Teacher කෙනෙකුට තමන්ට පවරා ඇති පන්තියේ පමණක් Student / Marks / Attendance / Subject data වෙනස් කිරීම.
- වෙනත් පන්ති සඳහා View Only.
- Student Information register: DOB, Gender, Parent/Guardian, Contact, Address, Email.
- Excel/CSV මඟින් Student Bulk Upload.
- Teacher Information directory.
- Teacher / Principal accounts සඳහා individual creation සහ Bulk Staff Upload.
- Leave Application: Full Day, Half Day, Short Leave.
- Leave Category: Casual, Medical, Duty, Other.
- Half Day = 0.5 leave day.
- Short Leave = උපරිම පැය 1ක්; එක් ගුරුවරයෙකුට මාසයකට අවස්ථා 2ක්. Pending සහ Approved requests දෙකම monthly limit එකට ගණනය වේ; Rejected requests ගණනය නොවේ.
- Principal/Admin Leave Approval: Approve / Reject සහ Comment.
- Principal Leave Reports: Staff-wise totals, CSV export, Print / Save as PDF.
- Full Day leave සඳහා Calendar Days හෝ Working Days තෝරාගැනීමේ setting එක. Working Days තෝරාගත් විට සෙනසුරාදා, ඉරිදා සහ Principal විසින් ඇතුළත් කරන School Holidays ඉවත් වේ.
- Login screen එකේ Remember Username සහ browser password-manager autocomplete. Password එක app localStorage එකේ plain text ලෙස ගබඩා නොකරයි; Supabase Auth session එක device එකේ පවත්වාගනී.

## දැනට තිබෙන Supabase Project

Project ref: `ufhysirwmtglbtrwokwm`

Project URL සහ Publishable Key දැනටමත් `www/cloud-config.js` තුළ ඇත. එය නැවත වෙනස් කිරීමට අවශ්‍ය නැත. **Secret / Service Role Key එක කිසිවිටෙක `www/cloud-config.js`, APK හෝ GitHub source එකට ඇතුළත් නොකරන්න.**

## V4.0 Upgrade එක යෙදවීම

### 1. පළමුව Backup එකක් ගන්න

පවතින app එකේ Admin ලෙස login වී Settings → Download backup භාවිතයෙන් `school-data.json` ලබාගන්න. GitHub repository එකේ දැනට තිබෙන source එකත් තබාගන්න.

### 2. Database migration එක Run කරන්න

Supabase Dashboard → SQL Editor → New Query වෙත යන්න.

`supabase/migrations/002_sis_v4.sql` ගොනුවේ සම්පූර්ණ SQL එක paste කර Run කරන්න.

**වැදගත්:** `001_online_school.sql` නැවත Run කරන්න එපා. දැනට තිබෙන admin profile එක නැවත INSERT කරන්නත් එපා.

Migration එක:
- `principal` සහ `class_teacher` roles එකතු කරයි.
- දැනට `teacher` role එකේ class assignments ඇති accounts `class_teacher` බවට මාරු කරයි; එමගින් පැරණි class editing access එක පවතී.
- Teacher profile fields එකතු කරයි.
- Leave applications, leave settings සහ school holidays tables නිර්මාණය කරයි.

### 3. Updated Edge Function එක Deploy කරන්න

Project root එකේ PowerShell විවෘත කර:

```powershell
npx.cmd supabase functions deploy school-api --use-api
```

Deploy එක සාර්ථක වූ පසු Supabase Dashboard → Edge Functions තුළ `school-api` update වී ඇති බව බලන්න.

### 4. GitHub Project එක Update කරන්න

V4.0 package එක extract කර එහි files/folders ඔබගේ දැනට තිබෙන local project folder එකට copy කරන්න.

- Existing `.git` folder එක මකා නොදමන්න.
- `www/cloud-config.js` හි තිබෙන Project URL සහ Publishable Key තබාගන්න.
- `supabase/migrations/001_online_school.sql` නැවත run නොකරන්න.
- `002_sis_v4.sql` පමණක් අලුතින් run කරන්න.

PowerShell හි project root එකේ:

```powershell
git status
git add .
git commit -m "Upgrade to Siddhartha Information System V4.0"
git push origin main
```

### 5. Android APK Build කරන්න

GitHub repository → Actions → **Build Android APK** වෙත යන්න.

Workflow එක Android project එක generate කළ පසු `scripts/apply-android-icons.mjs` මඟින් පාසල් Logo එක Android launcher icon එකට යොදයි. අලුත් workflow run එක සාර්ථක වූ පසු Artifacts යටතේ `Siddhartha-School-App-Android-APK` download කර phone එකට install කරන්න.

PWA එක GitHub Pages workflow එකෙන් update වේ. Android app එකේ පැරණි cached version එකක් පෙනේ නම් app එක close කර නැවත open කරන්න; අවශ්‍ය නම් අලුත් APK එක install කරන්න.

## Role සහ Permission Rules

| Role | View all classes | Edit academic class data | Manage accounts | Leave approval |
|---|---:|---:|---:|---:|
| Admin | Yes | All classes | Yes | Yes |
| Principal | Yes | No | Yes (not Admin accounts) | Yes |
| Class Teacher | Yes | Assigned classes only | No | No |
| Teacher | Yes | No | No | No |
| Assistant | Yes | No | No | No |

Principal/Admin account creation සහ Bulk Staff Upload භාවිතයෙන් `principal`, `class_teacher`, `teacher`, `assistant` accounts සාදන්න පුළුවන්. `class_teacher` role එකට අවම වශයෙන් එක් class assignment එකක් අවශ්‍යයි.

## Leave Management Rules

- Full Day: From Date සහ To Date අනුව ස්වයංක්‍රීයව ගණනය වේ. Submit කිරීමට පෙර Principal/Admin විසින් Leave Settings තුළ Calendar Days හෝ Working Days තෝරා තිබිය යුතුය.
- Half Day: එක් දිනයක්, Morning හෝ Afternoon; 0.5 day.
- Short Leave: එක් දිනයක්; Start Time සහ End Time; උපරිම පැය 1; මාසයකට occasions 2.
- Short Leave monthly allowance එක Pending + Approved requests ගණනය කරයි. Rejected request එකක් allowance එකෙන් ඉවත් වේ.
- Leave Category: Casual / Medical / Duty / Other.
- Application එක submit කළ පසු Principal/Admin Leave Approval screen එකෙන් Approve / Reject කළ හැක.
- Working Days mode එක භාවිතා කරන්නේ නම් අදාළ පාසල් නිවාඩු දිනයන් Leave Settings තුළ ඇතුළත් කරන්න.

## පරීක්ෂා කළ යුතු දේ

1. Admin සහ Principal login.
2. Principal account එකක් create කිරීම.
3. Class Teacher account එකක් class assignment සමඟ create කිරීම.
4. Class Teacher ට තමන්ගේ පන්තියේ student එකක් add/edit/delete කළ හැකිදැයි බලන්න.
5. වෙනත් පන්තියක් තෝරා edit controls නොමැති බව තහවුරු කරන්න.
6. Student Excel/CSV bulk upload.
7. Teacher/Principal account bulk upload.
8. Full Day, Half Day සහ Short Leave application.
9. Short Leave එක පැය 1 ඉක්මවූ විට reject වීම සහ මාසයකට තුන්වැනි request එක reject වීම.
10. Principal approval, leave reports, CSV export සහ Print / Save as PDF.
11. Existing Marks, Attendance, Reports සහ backup/restore වැඩ කරන බව තහවුරු කරන්න.

## තවම තහවුරු කළ යුතු පාසල් තීරණය

Full Day leave සඳහා Calendar Days ද Working Days ද භාවිතා කළ යුතුද යන්න Principal → Leave Settings තුළ තෝරාගත යුතුය. Working Days mode එකේදී සති අන්ත සහ ඇතුළත් කළ පාසල් නිවාඩු දින ඉවත් වේ.

## Project Checks

```powershell
npm.cmd run check
node --check www/sis-v4.js
node --check www/app.js
node --check www/online.js
node --check www/v3.js
```

`npm run check` සහ JavaScript syntax checks සාර්ථක වීම deploy එක හෝ APK build එක සාර්ථක වූ බව නොපෙන්වයි; GitHub Actions සහ Supabase deployment status වෙනම තහවුරු කරන්න.

## Cross-Platform Edition – Windows, macOS, iPhone සහ iPad

SIS V4.0 Cross-Platform Edition එක සඳහා Windows Desktop `.exe`, macOS `.dmg`, Capacitor iOS project සහ installable PWA build paths එකතු කර ඇත. සියලු platforms එකම `www` application එක සහ දැනට තිබෙන Supabase backend එක භාවිත කරයි. Setup, local build commands, GitHub Actions artifacts, iOS signing සහ platform සීමා සඳහා `CROSS_PLATFORM_SETUP_SINHALA.md` කියවන්න.

```powershell
npm install
npm run check
npm run build
```

Windows installer build: `npm run desktop:dist:win` (Windows computer එකක). macOS installer build: `bash scripts/create-macos-icon.sh` පසුව `npm run desktop:dist:mac` (macOS computer එකක). iOS native project සඳහා Mac + Xcode අවශ්‍ය වේ; iPhone/iPad PWA එක Safari → Share → Add to Home Screen මඟින් install කළ හැක.


## SIS 4.1.0 – Export, Print, Student Contacts සහ Staff Chat

### Download / Print Center
- සියලුම logged-in Modules තුළ `Download & Print` toolbar එක පෙන්වයි.
- Current screen එකට අදාළ Excel (`.xlsx`) සහ CSV export ලබාගත හැක.
- `Print / Save PDF` මඟින් A4 Portrait හෝ Landscape Print dialog එක විවෘත වේ. Browser Print dialog එකේ `Save as PDF` තෝරා PDF එක සුරකින්න.
- Admin / Principal සඳහා whole-school workbook එකක් ඇත: Summary, Students, Marks, Attendance, Subjects සහ Teachers worksheets.
- Android Capacitor තුළ exported files native Share / Save sheet හරහා යවයි.
- Export එකේ file generation සහ size පරීක්ෂා කරයි. අවසාන device/browser download එක සහ PDF printer output එක target device එකේ අතින් පරීක්ෂා කළ යුතුය.

### Student Contact Fields
- Student Phone, Parent / Guardian Phone, Secondary Contact සහ WhatsApp Number.
- Student Excel template එකට අදාළ columns එකතු කර ඇත.
- Phone numbers text ලෙස තබා leading zero සහ country code ආරක්ෂා කරයි.
- Admin / Principal හට සියලු student contact details පෙන්වයි. Class Teacher හට තමන්ට පවරා ඇති පන්තියේ contacts පමණක් පෙන්වයි. අනෙක් staff roles සඳහා contact fields server-side response එකෙන් ඉවත් කරයි.

### Staff Chat
- Whole School staff group එක.
- SIS class list එකේ සෑම පන්තියකටම වෙනම staff chat group එකක්.
- Class group access එක active staff profile එකේ assigned classes අනුව server-side පරීක්ෂා කරයි. Admin / Principal හට සියලු groups වෙත ප්‍රවේශය ඇත.
- Messages උපරිම අකුරු 2,000ක්; latest messages 100ක් පෙන්වයි; open chat එකේදී තත්පර 15කට වරක් refresh වේ.
- Browser notification permission එක user විසින් Enable Notifications button එකෙන් ලබාදිය හැක.
- දැනට Staff-only chat වේ. Student / Parent self-service login accounts මෙම source එකේ නොමැති නිසා දෙමාපියන්ට chat access ලබාදෙන්නේ නැත.

### Database Migration / Deploy
1. පළමුව `Settings → Download backup` භාවිතයෙන් backup එකක් ගන්න.
2. Supabase SQL Editor තුළ `supabase/migrations/003_sis_410_chat.sql` එක එක් වරක් Run කරන්න.
3. Updated Edge Function එක deploy කරන්න:
   `npx.cmd supabase functions deploy school-api --use-api`
4. Project root එකේ `npm.cmd ci`, `npm.cmd run check`, `npm.cmd run build` ධාවනය කරන්න.
5. GitHub Actions Web/PWA සහ Android workflows build සාර්ථකද බලන්න.
6. Android APK install කර Excel download, CSV download, print/save PDF, staff-only chat, assigned-class permissions සහ phone-number privacy පරීක්ෂා කරන්න.

**Important:** `npm run check` project structure සහ JavaScript syntax checks පමණක් පරීක්ෂා කරයි. එය Supabase migration/deployment, Android APK build, browser download, PDF output හෝ live chat production test එකක් නොවේ.


## SIS 4.1.0 – Cross-Platform Update System

- Windows: GitHub Releases හරහා auto-check, background download සහ Restart & Install.
- Android: Google Play In-App Updates + compatible web assets සඳහා GitHub Release Live Update.
- iOS: compatible web assets සඳහා Live Update; native binary updates App Store / TestFlight හරහා පමණි.
- Web/PWA: Service Worker update check සහ refresh prompt.
- Settings → Update Center තුළ manual update check එකක් ඇත.

Update එකක් install කිරීමෙන් දෙවන App එකක් නිර්මාණය නොවේ. එකම App ID සහ Android signing key රඳවාගෙන දැනට ඇති App එක update වේ. Native platform changes සඳහා අදාළ platform release package එක අවශ්‍ය වේ. සම්පූර්ණ සීමා සහ release steps සඳහා `CROSS_PLATFORM_SETUP_SINHALA.md` බලන්න.
