SIS V4.0.2 UPDATE SYSTEM PATCH

මෙම Patch එක SIS_V4_CrossPlatform_4.0.1 project එකට යෙදීමට:

1. ඔබගේ දැනට තිබෙන Siddhartha_Online_Android project folder එකේ backup එකක් ගන්න.
2. මෙම ZIP එක project root folder එකට Extract කරන්න. Folder structure merge/overwrite වීමට ඉඩ දෙන්න.
3. PowerShell එක project root එකේ open කර පහත commands එකින් එක run කරන්න:

   npm.cmd install
   npm.cmd run check
   npm.cmd run build

4. npm install මඟින් package-lock.json update වේ. එය Git status තුළ පෙන්වන්නේද බලන්න.
5. පහත commands මඟින් patch එක commit/push කරන්න:

   git status --short
   git add package.json package-lock.json desktop/main.cjs scripts/configure-android-signing.mjs scripts/check-project.mjs .github/workflows/android-apk.yml .github/workflows/release.yml CROSS_PLATFORM_SETUP_SINHALA.md
   git diff --cached --check
   git commit -m "Add signed Android releases and Windows auto updates"
   git push origin main

6. GitHub Actions තුළ "Build Signed Android APK and AAB" workflow එක සාර්ථකද බලන්න.
7. GitHub Release එක සෑදීමට version එක package.json හි 4.0.2 බව තහවුරු කර:

   git tag v4.0.2
   git push origin v4.0.2

8. Actions තුළ "Release SIS Cross-Platform Apps" workflow එක සාර්ථක වූ පසු GitHub Releases තුළ Windows EXE, Android APK/AAB සහ macOS DMG පෙන්විය යුතුය.

SECURITY:
- .jks file එක, passwords හෝ Base64 value එක GitHub repository එකට commit නොකරන්න.
- GitHub Actions Secrets හතරේ නාම නිවැරදි බව තහවුරු කරන්න:
  ANDROID_KEYSTORE_BASE64
  ANDROID_KEYSTORE_PASSWORD
  ANDROID_KEY_ALIAS
  ANDROID_KEY_PASSWORD
- Keystore එකේ වෙනම offline backup එකක් තබාගන්න.

IMPORTANT MIGRATION:
- දැනට install කර ඇති Android Debug APK එක නව Release Keystore එකෙන් sign කළ APK එකට සෘජුව update කළ නොහැක. පළමු වරට පමණක්, cloud sync තහවුරු කර local-only data backup/export කර, පැරණි app එක uninstall කර නව signed APK එක install කරන්න.
- ඊළඟ Android APK releases එකම Keystore එකෙන් sign වන බැවින් Android package signature එක ගැළපේ.
- Windows V4.0.1 installer එකට updater component එක නොතිබුණහොත් V4.0.2 EXE එක manually install කළ යුතු පළමු migration එක මෙයයි. V4.0.2 සිට පසුව නිකුත් කරන Windows releases auto-update පරීක්ෂා කරයි.
- Windows Auto Update සඳහා GitHub Release එක published (draft නොවන) විය යුතුය.
- macOS DMG දැනට manual update වේ. macOS automatic update සඳහා Developer ID code signing සහ notarization අවශ්‍ය වේ.
- iOS physical-device/TestFlight/App Store release සඳහා වෙනම Apple Developer signing workflow එක අවශ්‍ය වේ.
