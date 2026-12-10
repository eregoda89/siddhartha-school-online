# Siddhartha Central College – Online & Android Edition (V3.2)

මෙය ඔබ ලබාදුන් Siddhartha Offline School V3.1 පද්ධතිය පදනම් කරගෙන සකස් කළ Online Web/PWA + Android Capacitor project එකකි.

## මේ වන විට සම්පූර්ණ කර ඇති දේ

- මුල් V3.1 dashboard, marks, reports, attendance, students, subjects, presentations සහ teacher tools ඇතුළත් කර ඇත.
- Supabase Project URL සහ Publishable Key `www/cloud-config.js` තුළ configure කර ඇත.
- ඔබ Supabase SQL Editor එකෙන් database setup SQL සාර්ථකව Run කර ඇත.
- `admin@login.siddhartha.local` Auth user එක නිර්මාණය කර ඇත.
- එම user සඳහා `school_profiles` හි `username=admin`, `role=admin`, `active=true` profile එක පවතින බව ඔබගේ screenshot එකෙන් තහවුරු කර ඇත.
- Duplicate profile එකක් නැවත INSERT නොකරන්න. Admin profile එක දැනටමත් තිබේ.

## App එකේ පහසුකම්

- Online username/password login (Supabase Auth).
- Admin, Teacher සහ Assistant roles.
- Teacher/Assistant සඳහා පැවරූ පන්ති පමණක් server එකෙන් ලබාදීම.
- Student, marks, attendance සහ school data එක shared cloud database එකේ තබාගැනීම.
- Excel/CSV marks upload සහ teacher bulk upload.
- Excel templates, JSON backup/restore, PowerPoint export සහ PDF print/download.
- Realtime change signal සහ revision conflict protection.
- PWA install සහ Capacitor Android APK build workflow.

**සටහන:** Excel/CSV upload එකෙන් marks හෝ teacher accounts import කරයි. ඕනෑම PDF/Word/photo file එකක් cloud file library එකක් ලෙස ගබඩා කිරීම මෙම version එකේ ඇතුළත් නැත. එවැනි file library එකක් අවශ්‍ය නම් Supabase Storage module එක වෙනම එක් කළ යුතුය.

## 1. Supabase Project තොරතුරු

Project ref: `ufhysirwmtglbtrwokwm`

Project URL සහ Publishable Key දැනටමත් `www/cloud-config.js` තුළ සකසා ඇත. Publishable Key එක client-side app එකේ තිබීම සාමාන්‍ය දෙයකි. **Secret/Service Role Key එක කිසිවිටෙක browser config, APK, GitHub source code හෝ public chat එකකට ඇතුළත් නොකරන්න.**

## 2. Database තත්ත්වය

ඔබ SQL setup එක දැනටමත් සාර්ථකව Run කර ඇති නිසා database migration එක නැවත Run කිරීම අවශ්‍ය නැත. Admin profile එකත් දැනටමත් තිබේ. නැවත INSERT කරන්න එපා.

තත්ත්වය පරීක්ෂා කිරීමට Supabase → SQL Editor → New Query තුළ `supabase/VERIFY_SETUP.sql` ගොනුවේ SQL එක Run කරන්න. එය read-only query එකකි.

## 3. ඉතිරි ප්‍රධාන වැඩය – Edge Function Deploy කිරීම

Online login එකට සහ cloud database read/write එකට `school-api` Edge Function එක Supabase project එකට deploy කළ යුතුය.

### ක්‍රමය A – Supabase connection එක ChatGPT තුළ සම්බන්ධ කළ පසු

Supabase integration එක connect කළ පසු project ref `ufhysirwmtglbtrwokwm` වෙත `school-api` function එක deploy කළ හැක. කිසිම Secret/Service Role Key එක chat එකට paste කිරීම අවශ්‍ය නැත.

### ක්‍රමය B – ඔබගේ Windows Computer එකෙන් Supabase CLI

1. Project ZIP එක Extract කරන්න.
2. Extract කළ `Siddhartha_Online_Android` folder එක තුළ Command Prompt / PowerShell විවෘත කරන්න.
3. Supabase CLI install කර login වන්න. Official guide: https://supabase.com/docs/guides/cli
4. පහත commands එකින් එක run කරන්න:

```powershell
supabase login
supabase link --project-ref ufhysirwmtglbtrwokwm
supabase functions deploy school-api --use-api
```

Database SQL එක දැනටමත් Run කර ඇති බැවින් `supabase db push` නැවත run කිරීම අවශ්‍ය නැත.

Deploy වූ පසු Supabase Dashboard → Edge Functions තුළ `school-api` පෙන්විය යුතුය.

## 4. Admin Login

- App username: `admin`
- Supabase Auth email: `admin@login.siddhartha.local`
- Password: ඔබ Supabase Auth user එක සෑදීමේදී තෝරාගත් password එක.

Password එක app එකට හෝ source code එකට ලියා නැත. එය ආරක්ෂිතව ඔබ ළඟ තබාගන්න.

## 5. GitHub හරහා Web App සහ APK Build කිරීම

මෙම project එකේ GitHub Actions workflows ඇතුළත් කර ඇත:

- `.github/workflows/github-pages.yml` – Web/PWA deploy.
- `.github/workflows/android-apk.yml` – Android debug APK build.
- `.github/workflows/deploy-supabase.yml` – Supabase Edge Function deploy (GitHub Secret එකක් අවශ්‍යයි).

### GitHub upload

1. GitHub හි repository එකක් සාදන්න. Free hosting භාවිතා කිරීමට public repository එකක් තෝරාගත හැක; source code එකේ student records හෝ Secret/Service Role Key නැති බව තහවුරු කරන්න.
2. ZIP එක Extract කර එහි ඇතුළත ඇති සියලු files/folders repository එකේ root වෙත upload කරන්න.
3. Default branch එක `main` විය යුතුය.
4. Repository → Settings → Pages → Build and deployment → Source = **GitHub Actions** තෝරන්න.
5. Actions tab එකේ workflows සක්‍රිය කර `Deploy web/PWA edition` සහ `Build Android APK` run වීමට ඉඩ දෙන්න.
6. Android APK build එක සාර්ථක වූ පසු Actions → Build Android APK → Artifacts යටතේ `Siddhartha-School-App-Android-APK` download කරන්න.

### Supabase auto-deploy workflow (විකල්ප)

`.github/workflows/deploy-supabase.yml` workflow එක ක්‍රියාත්මක කිරීමට GitHub repository → Settings → Secrets and variables → Actions තුළ `SUPABASE_ACCESS_TOKEN` නමින් Supabase Personal Access Token එකක් save කරන්න. Token එක source code එකට හෝ chat එකට දාන්න එපා.

## 6. Android App එක Install කිරීම

APK artifact එක download කර Android phone එකට යවන්න. File එක open කර install කරන්න. Android විසින් “Install unknown apps” අවසරය ඉල්ලුවහොත් ඔබගේම build artifact එක බව තහවුරු කර browser/file manager එකට අවසර දෙන්න.

මෙම workflow එක debug/test APK එකක් නිර්මාණය කරයි. Play Store release සඳහා signed release build සහ Play Console registration අවශ්‍ය වේ.

## 7. පරණ Local දත්ත Online වෙත ගෙන යාම

පැරණි V3.1 app එකේ browser localStorage තුළ සැබෑ දත්ත තිබේ නම්:

1. පැරණි app එකෙන් Settings → Download backup තෝරා `school-data.json` ලබාගන්න.
2. Online app එකට `admin` ලෙස login වන්න.
3. Settings → Restore backup වෙත ගොස් JSON file එක upload කරන්න.
4. `Backup restored to the online database` status එක පෙන්වන බව තහවුරු කරන්න.

Backup එකේ පැරණි local usernames/passwords තිබුණත් ඒවා Supabase Auth accounts බවට ස්වයංක්‍රීයව පත් නොවේ. Online teacher accounts Admin විසින් app එකේ Accounts / Teacher Bulk Upload හරහා නැවත සාදන්න.

## 8. පරීක්ෂා කළ යුතු දේ

- Admin `admin` username එකෙන් login වීම.
- Cloud status එක `Connected — school data is online.` වීම.
- Test class එකක test student/marks ඇතුළත් කර Save වීම.
- දෙවන browser/device එකකින් login වී data update වීම.
- Excel/CSV upload සහ JSON backup/download/restore.
- Teacher account එකක් සෑදීම සහ එයට පවරා ඇති පන්තිය පමණක් පෙනීම.

සැබෑ සිසුන්ගේ දත්ත ඇතුළත් කිරීමට පෙර test accounts සහ test records භාවිතා කර පරීක්ෂා කරන්න. නිතර JSON backup එකක් download කර ආරක්ෂිතව තබන්න.

## 9. තාක්ෂණික සීමා

- මෙම package එක සකස් කර ඇත; Supabase Edge Function එක remote project එකට deploy කර නැත.
- මෙම build environment එකේ Android SDK නොමැති බැවින් APK binary එක මෙහි compile කර නැත. GitHub Actions workflow එක එය cloud build කිරීමට සකස් කර ඇත.
- Supabase Free Plan එකේ usage, storage, egress සහ inactivity සීමා තිබිය හැක. පාසලේ production භාවිතයට පෙර වත්මන් pricing/limits පරීක්ෂා කරන්න.
- PDF print/save හැසිරීම Android WebView අනුව වෙනස් විය හැක; අවශ්‍ය නම් Chrome PWA එකෙන් PDF save කරන්න.
