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


## 9. SIS V4.0.2 – Signed Android Builds සහ Windows Auto Update

මෙම Update System එක සඳහා GitHub Repository → Settings → Secrets and variables → Actions යටතේ පහත Repository Secrets හතර තිබිය යුතුය:

- `ANDROID_KEYSTORE_BASE64` – `siddhartha-release.jks` file එකේ Base64 value එක.
- `ANDROID_KEYSTORE_PASSWORD` – Keystore password එක.
- `ANDROID_KEY_ALIAS` – `siddhartha-release`.
- `ANDROID_KEY_PASSWORD` – Key password එක. Key generation අවස්ථාවේ key password එකට Enter භාවිත කළේ නම් Keystore password එකම යොදන්න.

කිසිදු `.jks` file එකක්, password එකක් හෝ Base64 secret එකක් Git repository එකට commit නොකරන්න.

### Android Release Build

`Build Signed Android APK and AAB` workflow එක `main` branch එකට push කිරීමෙන් හෝ Actions තුළින් manually run කිරීමෙන් signed APK සහ Play Store සඳහා AAB නිපදවයි. `ANDROID_VERSION_CODE` සඳහා GitHub `run_id` භාවිත කරයි. APK එක sideload update සඳහාත් AAB එක Play Console upload සඳහාත් යොදාගත හැක.

දැනට භාවිත කරන Debug APK එකේ certificate එක අලුත් Release Keystore එකට වෙනස් නම්, පළමු migration එකේදී app එක uninstall කර Release APK එක install කිරීමට සිදුවේ. Uninstall කිරීමට පෙර Cloud Sync සාර්ථක බව තහවුරු කර Local-only data export/backup කරගන්න. ඊළඟ Release APK සියල්ලම එකම Keystore එකෙන් sign වන නිසා compatible Android install එකක් ලෙස update කළ හැක. Android sideload APK එකක් Windows වගේ silent auto-update නොවේ; APK එක download කර user විසින් install කළ යුතුය.

### Windows Auto Update සහ Cross-Platform Release

Windows NSIS installer එක `electron-updater` හරහා GitHub Releases පරීක්ෂා කරයි. අලුත් version එකක් තිබේ නම් download කිරීමට සහ restart කර install කිරීමට user confirmation ලබාදෙයි. මෙම updater එක Windows packaged app සඳහා පමණක් සක්‍රියයි. macOS DMG එක දැනට manual update වේ; automatic macOS update සඳහා Developer ID signing සහ notarization අවශ්‍ය වේ.

නව release එකක් සෑදීමට:

1. `package.json` හි version එක `4.0.2` සිට `4.0.3` වැනි ඊළඟ version එකට වැඩි කරන්න.
2. `npm install` කර `package-lock.json` update කරන්න.
3. `npm run check` සහ `npm run build` සාර්ථක බව පරීක්ෂා කරන්න.
4. වෙනස්කම් `main` වෙත commit/push කරන්න.
5. එම version එකට සමාන tag එකක් push කරන්න: `git tag v4.0.3` සහ `git push origin v4.0.3`.
6. `Release SIS Cross-Platform Apps` workflow එක Windows EXE, macOS DMG, signed Android APK/AAB සහ updater metadata GitHub Release එකට publish කරයි.

V4.0.1 හෝ updater code නොමැති පෙර Windows installer එකකින් පළමු වරට V4.0.2 වෙත යාමට නව installer එක manually download කර install කරන්න. එම V4.0.2 installer එකෙන් පසුව නිකුත් කරන Windows releases සඳහා in-app auto-update ක්‍රියා කරයි.

GitHub Release workflow එකට tag එක `package.json` version එකට ගැළපිය යුතුය. උදාහරණයක් ලෙස `package.json` version `4.0.3` නම් tag එක `v4.0.3` විය යුතුය.
