# SIS V4.0 – Cross-Platform Edition

මෙම upgrade එක දැනට තිබෙන SIS V4.0 Web/PWA සහ Android පහසුකම් ඉවත් නොකර Windows Desktop, macOS Desktop සහ iOS build paths එකතු කරයි. එකම `www` application එක සහ එකම Supabase backend එක සියලුම platforms සඳහා භාවිත වේ.

## Platforms

| Platform | භාවිතා කරන ක්‍රමය | Build / Install |
|---|---|---|
| Windows | PWA | Microsoft Edge හෝ Chrome → Install this site as an app |
| Windows | Desktop app | GitHub Actions වෙතින් Windows NSIS `.exe` installer |
| macOS | PWA | Safari → File → Add to Dock, හෝ Chrome Install |
| macOS | Desktop app | GitHub Actions වෙතින් `.dmg` (Intel x64 සහ Apple Silicon arm64) |
| iPhone / iPad | PWA | Safari → Share → Add to Home Screen |
| iPhone / iPad | Native iOS | Capacitor iOS project; Xcode signing අවශ්‍යයි |
| Android | Existing app | දැනට තිබෙන Capacitor Android APK workflow එක |
| Web | Existing PWA | GitHub Pages workflow එක |

## 1. පළමු වරට Setup කිරීම

Project root එකේ PowerShell / Terminal විවෘත කර:

```bash
npm install
npm run check
npm run build
```

`npm install` කිරීමෙන් `package.json` අනුව `package-lock.json` යාවත්කාලීන වේ. එම වෙනස පරීක්ෂා කර source repository එකට commit කරන්න.

## 2. Windows Desktop EXE

Windows 10/11 computer එකක:

```powershell
npm install
npm run check
npm run build
npm run desktop:dist:win
```

Installer එක `release/` folder එකේ ලැබේ. `Siddhartha-Information-System-4.0.1-Windows-x64.exe` වැනි නමක් භාවිත වේ.

Windows installer එක දැනට code-sign නොකළ build එකකි. එබැවින් SmartScreen warning එකක් පෙන්විය හැක. පාසලෙන් පිටත පුළුල්ව බෙදාහැරීමට code-signing certificate එකක් යෙදීම නිර්දේශ කෙරේ.

## 3. macOS Desktop DMG

macOS computer එකක Xcode Command Line Tools, Node.js 22 සහ npm ස්ථාපනය කර:

```bash
npm install
npm run check
npm run build
bash scripts/create-macos-icon.sh
npm run desktop:dist:mac
```

DMG එක `release/` folder එකේ ලැබේ. Build එක Intel x64 සහ Apple Silicon arm64 සඳහා නිපදවීමට සකසා ඇත.

දැනට CI DMG එක code-sign/notarize කරන්නේ නැත. macOS Gatekeeper warning එකක් ඇති විය හැක. පාසලෙන් පිටත නිල බෙදාහැරීම සඳහා Apple Developer ID certificate සහ notarization setup එකක් අවශ්‍ය වේ.

## 4. iPhone / iPad Native Project

Mac computer එකක Xcode ස්ථාපනය කර:

```bash
npm install
npm run ios:add
bash scripts/apply-ios-icons.sh
npm run ios:sync
npm run ios:open
```

ඉන්පසු Xcode තුළ `ios/App/App.xcworkspace` විවෘත කර Signing & Capabilities යටතේ ඔබගේ Apple Team තෝරන්න. Physical iPhone/iPad එකකට install කිරීම, TestFlight හෝ App Store release කිරීම සඳහා Apple signing certificate, provisioning profile සහ අදාළ Apple Developer account අවශ්‍ය වේ.

`.github/workflows/ios-simulator-build.yml` මඟින් unsigned iOS Simulator build එකක් පරීක්ෂා කර artifact එකක් ලබාදෙයි. එම simulator artifact එක physical iPhone එකකට install කළ හැකි IPA එකක් නොවේ.

## 5. PWA Install කිරීම

### Windows (Edge)
1. SIS website එක Microsoft Edge තුළ විවෘත කරන්න.
2. Browser menu `...` → Apps → Install this site as an app තෝරන්න.
3. Desktop/Start Menu shortcut එකෙන් විවෘත කරන්න.

### Windows (Chrome)
1. SIS website එක Chrome තුළ විවෘත කරන්න.
2. Address bar එකේ Install icon එක හෝ `...` → Cast, save and share → Install page as app තෝරන්න.

### macOS (Safari)
1. SIS website එක Safari තුළ විවෘත කරන්න.
2. File → Add to Dock තෝරන්න (macOS අනුව මෙනු නාමය වෙනස් විය හැක).

### iPhone / iPad
1. Safari තුළ SIS website එක විවෘත කරන්න.
2. Share → Add to Home Screen තෝරන්න.
3. Add කරන්න.

PWA එක install කිරීම සඳහා App Store / Play Store account එකක් අවශ්‍ය නැත. නමුත් cloud login සහ shared data සඳහා Internet සම්බන්ධතාවය අවශ්‍ය වේ.

## 6. GitHub Actions Build Artifacts

Repository → Actions වෙත ගොස්:

- `Build SIS Desktop Apps`: Windows `.exe` සහ macOS `.dmg` artifacts.
- `Build SIS iOS Simulator App`: iOS Simulator සඳහා unsigned `.app` archive.
- `Build Android APK`: පවතින Android APK workflow.
- `Deploy web/PWA edition`: GitHub Pages website.

Workflows `main` branch එකට අදාළ source වෙනස්කම් push කළ විට ස්වයංක්‍රීයව ක්‍රියාත්මක විය හැක. අවශ්‍ය විට `workflow_dispatch` හරහා අතින් Run කළ හැක.

## 7. Database සහ User Data ආරක්ෂාව

- Windows, macOS, iOS, Android සහ PWA එකම Supabase project URL සහ public publishable key භාවිත කරයි.
- Desktop app එකේ Supabase publishable key එක client-side configuration එකක් ලෙස package වේ. මෙය public key එකක් වන අතර Database access එක RLS / Edge Function authorization මඟින් සීමා කළ යුතුය.
- කිසිවිටෙක `service_role` හෝ `sb_secret_` key එක `www/cloud-config.js`, desktop bundle, APK, iOS bundle හෝ GitHub source එකට දාන්න එපා.
- App update එකක් install කිරීමෙන් Supabase Database records මැකෙන්නේ නැත. Database migration වෙනම, backup එකක් ගෙන, අවශ්‍ය විට පමණක් ක්‍රියාත්මක කරන්න.
- Desktop app එකේ export/print/download සහ Supabase login ක්‍රියාකාරී බව සෑම platform build එකකම පරීක්ෂා කරන්න.

## 8. වැදගත් සීමාවන්

1. මෙම package එක build workflows සහ platform wrappers සකස් කරයි; මෙම environment එක තුළ Windows, macOS හෝ Xcode toolchains නොමැති බැවින් `.exe`, `.dmg` හෝ signed `.ipa` binary මෙහි build කර නැත.
2. iOS native distribution සඳහා macOS + Xcode + Apple signing අවශ්‍ය වේ. PWA ක්‍රමය iPhone/iPad මත ඉක්මනින් භාවිත කළ හැක.
3. Windows/macOS installers දැනට unsigned. Public distribution සඳහා code signing/notarization අවශ්‍ය විය හැක.
4. Supabase production project එකේ RLS policies, role permissions, CORS/Auth settings සහ Edge Function deployment වෙනම test කළ යුතුය.
5. SIS V4.0 business logic (Marks, Attendance, Student/Teacher records, Leave rules, approvals, reports) වෙනස් කර නැත. Platform wrapper සහ build configuration පමණක් එකතු කර ඇත.


## 9. SIS 4.1.0 – Cross-Platform Update System

SIS 4.1.0 update centre එක එකම installed application එක යාවත්කාලීන කිරීමට ක්‍රම කිහිපයක් භාවිතා කරයි. නව release එකක් සඳහා APK / installer / App Store package artifact එකක් build වීම සාමාන්‍යයි; එය දෙවන App එකක් නොව, එකම App ID සහ signing identity භාවිතයෙන් දැනට ඇති App එක replace/update කරයි. Supabase Cloud data සහ App local data uninstall නොකර update කළහොත් ආරක්ෂා වේ.

### Android
- `@capawesome/capacitor-app-update` මඟින් Google Play In-App Updates API භාවිතා කරයි.
- Optional updates සඳහා Flexible flow: update එක background එකේ download කර, download අවසන් වූ පසු user confirmation එකෙන් restart/install කරයි.
- Critical updates සඳහා Play Store ඉඩදෙන විට Immediate flow භාවිතා කළ හැක.
- `@capawesome/capacitor-live-update` මඟින් HTML/CSS/JavaScript web bundle එක GitHub Release එකෙන් SHA-256 checksum පරීක්ෂා කර download කරයි. Update එක ඊළඟ App restart එකේදී apply වේ.
- Play Core in-app update ක්‍රමය Google Play හරහා install කළ App සඳහාය. Sideload APK එකක් Play Store in-app update එකෙන් update නොවේ. Sideload users හට එකම package ID සහ එකම release keystore එකෙන් signed APK එක ලබාදී Android installer හරහා update කළ යුතුය.
- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`siddhartha-release`) සහ `ANDROID_KEY_PASSWORD` Secrets ආරක්ෂා කර තබන්න. Keystore එක වෙනස් කළහොත් දැනට install කළ app එක update කිරීම අසාර්ථක විය හැක.

### Windows Desktop
- `electron-updater` GitHub Releases පරීක්ෂා කර startup එකේදී auto-check කරයි.
- Update එකක් තිබේ නම් background download කරයි; download අවසන් වූ විට `Restart and Install` තෝරා එකම installed SIS application එක update කළ හැක.
- Settings → Update Center → `Check for Updates` මඟින් අතින් පරීක්ෂා කළ හැක.
- GitHub Release එකට Windows NSIS installer සහ `latest.yml` updater metadata publish විය යුතුය.

### iOS (iPhone / iPad)
- `@capawesome/capacitor-live-update` මඟින් binary-compatible HTML/CSS/JavaScript bundle updates ලබාගත හැක. ඒවා ඊළඟ App launch එකේ apply වේ.
- Native iOS code, plugin, permission, app icon හෝ native configuration වෙනස්කම් සඳහා අලුත් signed iOS build එක App Store Connect / TestFlight වෙත upload කළ යුතුය.
- iOS app එකට App Store update එක නිහඬව තමන් විසින් install කිරීමට අවසර නැත. Settings → Update Center මඟින් App Store listing එක විවෘත කළ හැක; automatic native app updates iOS App Store settings මත රඳා පවතී.
- දැනට repository එකේ iOS Simulator workflow එක unsigned simulator artifact එකක් පමණක් build කරයි. Physical iPhone/TestFlight/App Store release සඳහා Apple Developer account, certificates, provisioning profile සහ signed Xcode archive අවශ්‍යය.

### Web / PWA
- Service Worker එක නව Web assets සොයා cache කරයි.
- Update එක සූදානම් වූ විට user confirmation එකෙන් page refresh කර නව web version එක ලබාගත හැක.
- PWA update එක native Android/iOS binary හෝ Windows desktop executable එක update නොකරයි.

### Update සීමා සහ Data ආරක්ෂාව
- Live Update යොදාගන්නේ දැනට install කර ඇති native binary සමඟ compatible වන web assets සඳහා පමණි. අලුත් native plugin එකක් හෝ native feature එකක් එකතු කළහොත් store/installer binary release එකක් අවශ්‍ය වේ.
- Update apply කිරීමට පෙර unsaved form එකක් තිබේ නම් save කරන්න. Live Update bundle එක download කර `next bundle` ලෙස සකසන අතර mobile app එක close කර නැවත විවෘත කළ විට apply වේ.
- App ID `lk.school.siddhartha.online` වෙනස් නොකරන්න. Android release keystore සහ alias එකත් වෙනස් නොකරන්න.
- Google Play / App Store එකේ automatic updates user settings සහ store policy මත පාලනය වේ. App එකෙන් user approval නැතිව iOS app එක install කිරීම හෝ Android system installer bypass කිරීම කළ නොහැක.
- GitHub Release එකට `SIS-WebBundle-vX.Y.Z.zip` සහ `sis-live-update.json` එකතු වේ. Manifest එකේ SHA-256 checksum එක download කළ bundle එක verify කිරීමට භාවිතා කරයි.

### නව Version එකක් Release කිරීම
1. `package.json` සහ `package-lock.json` හි version එක වැඩි කරන්න (උදා: `4.1.0` → `4.1.1`).
2. `npm install` ධාවනය කර `package-lock.json` update කරන්න.
3. `npm run check` සහ `npm run build` සාර්ථක බව තහවුරු කරන්න.
4. වෙනස්කම් `main` branch වෙත commit කර push කරන්න.
5. Version එකට සමාන tag එකක් සාදන්න: `git tag v4.1.1` සහ `git push origin v4.1.1`.
6. `Release SIS Cross-Platform Apps` workflow එක Windows/macOS installers, signed Android APK/AAB සහ Android/iOS Live Update bundle + manifest GitHub Release එකට publish කරයි.
7. Android AAB එක Play Console වෙත upload කර review/testing සම්පූර්ණ කරන්න. iOS signed IPA/App Store release එක Apple Developer signing setup පසුව Xcode/App Store Connect හරහා කරන්න.

Android `versionCode` එක package version එකෙන් derive කරයි: `MAJOR * 10,000,000 + MINOR * 100,000 + PATCH * 1,000`. එබැවින් සෑම Play Store release එකකටම `package.json` version එක වැඩි කළ යුතුය. එකම version එක නැවත Play Store වෙත upload නොකරන්න.

පළමු SIS 4.1.0 build එකට Live Update / App Update native plugins ඇතුළත් වේ. එබැවින් 4.0.3 සිට 4.1.0 වෙත පළමු migration එකට Android APK/Play Store update හෝ Windows installer / iOS Store update එකක් අවශ්‍ය වේ. එයින් පසු binary-compatible web updates Android/iOS වෙත Live Update මඟින් ලබාදිය හැක.
