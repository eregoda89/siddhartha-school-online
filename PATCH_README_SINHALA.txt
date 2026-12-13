SIS 4.1.0 CROSS-PLATFORM UPDATE SYSTEM PATCH

මෙම Patch එක දැනට තිබෙන SIS 4.1.0 source project එකට යෙදීමට සකස් කර ඇත. වෙනම App එකක් හෝ දෙවන App ID එකක් නිර්මාණය නොකරයි. Android package ID / iOS bundle ID එක lk.school.siddhartha.online ලෙසම තබා ඇත.

1. දැනට තිබෙන project folder එක සහ Supabase school data backup කරන්න.
2. මෙම ZIP එක extract කර, එහි folder structure එක ඔබගේ existing project root එකට merge/overwrite කරන්න.
3. PowerShell තුළ project root එකට ගොස් පහත commands එකින් එක ධාවනය කරන්න:

   npm.cmd install
   npm.cmd run check
   npm.cmd run build

   වැදගත්: අලුත් Capacitor plugins දෙක package.json වෙත එකතු කර ඇත. npm.cmd install මඟින් package-lock.json යාවත්කාලීන කළ යුතුය. පළමු වරට npm.cmd ci භාවිතා නොකරන්න.

4. Git status පරීක්ෂා කර package-lock.json ද වෙනස් වී ඇති බව තහවුරු කරන්න.
5. වෙනස්කම් පරීක්ෂා කර commit/push කරන්න:

   git status --short
   git diff --check
   git add -A
   git diff --cached --check
   git commit -m "Add SIS 4.1.0 cross-platform update system"
   git push origin main

6. GitHub Actions තුළ පහත workflows සාර්ථකද පරීක්ෂා කරන්න:
   - Build Signed Android APK and AAB
   - Build SIS Desktop Apps
   - Build SIS iOS Simulator App
   - Deploy web/PWA edition

7. package.json version 4.1.0 බව තහවුරු කර release tag එක push කරන්න:

   git tag v4.1.0
   git push origin v4.1.0

8. Release SIS Cross-Platform Apps workflow එක සාර්ථක වූ පසු GitHub Releases තුළ Windows installer, Android APK/AAB, SIS-WebBundle-v4.1.0.zip සහ sis-live-update.json පෙන්විය යුතුය.

UPDATE ක්‍රියාකාරීත්වය:
- Windows: startup auto-check, background download, Restart and Install; Settings → Update Center තුළ manual check.
- Android: Google Play In-App Update (Play Store හරහා install කළ app සඳහා) සහ GitHub Release Live Update.
- iOS: Live Update web assets; native app update සඳහා App Store / TestFlight. iOS App Store එකෙන් user settings අනුව automatic updates සිදුවේ.
- Web/PWA: Service Worker update check සහ refresh prompt.

වැදගත් සීමාවන්:
- 4.1.0 යනු App Update සහ Live Update plugins අඩංගු පළමු native binary version එකයි. 4.0.3 සිට 4.1.0 වෙත native binary update එකක් අවශ්‍යය.
- Android Play in-app updates sideload APK එකකට ක්‍රියා නොකරයි. Play Store internal testing track එකෙන් install කර පරීක්ෂා කරන්න.
- iOS workflow එක දැනට unsigned Simulator build එකක් පමණි. Physical iPhone/TestFlight/App Store release සඳහා Apple Developer signing සහ App Store Connect setup අවශ්‍යය.
- Live Update bundle එක HTML/CSS/JavaScript වැනි binary-compatible web assets සඳහා පමණි. Native plugins, permissions හෝ native code වෙනස් කළහොත් අලුත් platform binary release එකක් අවශ්‍යය.
- Update package එක existing App එකම update කරයි. App ID, Android keystore සහ alias වෙනස් නොකරන්න.
- Android versionCode එක package.json version එකෙන් derive කරයි. සෑම Play Store release එකකටම package.json version එක වැඩි කරන්න.

SECURITY:
- .jks file, passwords, Supabase service_role key හෝ .env files GitHub repository එකට commit නොකරන්න.
- දැනට ඇති Android release keystore එක සහ එහි offline backup එක ආරක්ෂා කරන්න.
- Live Update bundle එක GitHub Release HTTPS URL එකෙන් download කර SHA-256 checksum එක පරීක්ෂා කරයි.
