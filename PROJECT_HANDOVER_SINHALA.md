\# SIDDHARTHA SCHOOL ONLINE – PROJECT HANDOVER



\## 1. Project Information



\- Project: Siddhartha School Online (SIS)

\- Current Version: 4.0.3

\- GitHub Repository: https://github.com/eregoda89/siddhartha-school-online

\- Main Branch: main

\- Latest known commit: 6ae5800

\- Development environment: Windows 11 / PowerShell



\## 2. Supported Platforms



The project is designed to support:



1\. Web Application / PWA

2\. Android Application

3\. Windows Desktop Application

4\. macOS Application

5\. iOS Simulator Build



\## 3. Technologies



\- Node.js 22

\- Capacitor

\- Electron

\- Java 21

\- Gradle

\- Android SDK

\- GitHub Actions

\- Supabase



\## 4. GitHub Workflows



Workflow files are located in:



`.github/workflows/`



Important workflows:



\- android-apk.yml

\- desktop-build.yml

\- ios-simulator-build.yml

\- github-pages.yml

\- release.yml



\## 5. Android Release Configuration



Android signing is configured using:



`scripts/configure-android-signing.mjs`



Keystore alias: `siddhartha-release`



GitHub Actions Secret names:



\- ANDROID\_KEYSTORE\_BASE64

\- ANDROID\_KEYSTORE\_PASSWORD

\- ANDROID\_KEY\_ALIAS

\- ANDROID\_KEY\_PASSWORD



ANDROID\_VERSION\_CODE uses github.run\_number.



IMPORTANT: Never upload the keystore, passwords, API keys or secret values to GitHub or ChatGPT.



\## 6. Latest Development Status (12 December 2026)



\- Project checks: Passed.

\- Android signed APK build: Passed.

\- Android Play Store AAB build: Passed.

\- Desktop build workflow: Passed after publishing configuration fix.

\- iOS Simulator workflow: Earlier failure requires further investigation.

\- Git working tree: Clean at latest recorded commit.



Latest known Android workflow fix: commit 6ae5800.



\## 7. Google Play Store Publishing



Current task: Complete Google Play Console setup and publish SIS 4.0.3.



Required release file:



`.aab`



Publishing route:



Google Play Console → Select App → Test and release → Create release → Upload AAB.



Current screen previously encountered: Add payment method. Verify the payment purpose before proceeding.



\## 8. Development Rules



When continuing development:



1\. Never rebuild the entire project from scratch.

2\. Preserve all existing features and functionality.

3\. Inspect existing source files before modifying them.

4\. Make changes carefully and incrementally.

5\. Run npm run check after modifications.

6\. Test relevant platform builds.

7\. Commit and push verified changes to GitHub.

8\. Explain each step in Sinhala.

9\. Keep technical terms, file names, commands and code in English.

10\. Guide the user one step at a time and wait for command outputs or screenshots.



\## 9. Future Development



Continue improving the existing SIS project, including:



\- Android updates

\- Google Play Store releases

\- Windows installer

\- macOS application

\- iOS build

\- Web/PWA improvements

\- Security and performance

\- Bug fixes and new features



\## 10. Important Instruction for Future ChatGPT Sessions



This is an existing project, not a new development project.



First inspect this handover document and the latest GitHub source code.



Continue from the latest committed version without losing existing functionality.



Always guide the user step by step in Sinhala.

