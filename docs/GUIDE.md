# Trackit guide

How Trackit is set up, how to release a new version, and how to add testers. Last updated 30 December 2026.

## Links

| What | Link |
| --- | --- |
| Join the test and install | https://play.google.com/apps/internaltest/4701378633284355557 |
| Play Store page (testers only, after joining) | https://play.google.com/store/apps/details?id=com.trackitapp.expenses |
| Play Console | https://play.google.com/console/u/0/developers/8453013732329973673/app/4974683816443626630/app-dashboard |
| Expo builds | https://expo.dev/accounts/shivagautam1517/projects/trackit-recovered/builds |
| App code (private) | https://github.com/shivakr07/trackit |
| Privacy policy (public) | https://shivakr07.github.io/trackit-privacy/ |

## Where things stand

- Version 1.4.1 (version code 6) is live in **internal testing**. Only people on the tester list can install it.
- Trackit is not public, and searching the Play Store won't find it.
- Google's 11 setup tasks and the 14-day closed test have not been started.
- Until Google reviews the app, its name may show as `com.trackitapp.expenses (unreviewed)`.

| Detail | Value |
| --- | --- |
| Package name | `com.trackitapp.expenses` (permanent) |
| Play Console account | kumarshiva0707@gmail.com, personal account |
| Expo account | shivagautam1517 |
| Signing key | Stored in the Expo account. Don't delete it. |

## Add more testers

Internal testing allows up to 100 people.

1. Open Play Console, then **Trackit > Test and release > Testing > Internal testing**.
2. Open the **Testers** tab and click the arrow next to **My test**.
3. Type the person's Gmail address, press Enter and save. Use the Gmail signed in to the Play Store on their phone.
4. Save the Testers page too, if it asks.
5. Send them the join link above. They open it, join and install.

To remove someone, delete their email from the same list.

## Release a new version

1. **Make and test the changes.**

   ```sh
   npm test
   npx expo-doctor
   npm run web
   ```

2. **Raise both numbers in `app.json`.** `versionCode` must go up every time, or Google rejects the file.

   ```json
   "version": "1.5.1",
   "versionCode": 8
   ```

3. **Save the code to GitHub.**

   ```sh
   git add -A
   git commit -m "feat: describe the change"
   git push
   ```

4. **Build the Play Store file.**

   ```sh
   npx eas-cli build --platform android --profile production
   ```

   When it finishes, download the `.aab` file from the Expo builds page.

5. **Upload it.** In **Internal testing**, click **Create new release**, upload the `.aab`, write what changed, then click **Next** and **Save and publish**.
6. **Check it on a phone.** Testers get the update through the Play Store, and their data stays. It can take an hour or more to appear.

A warning about a missing deobfuscation file is harmless. Stop if you see a red error.

## Make it public

1. Finish the 11 setup tasks on the Play Console dashboard.
2. Start a **closed test**. Internal testing doesn't count towards it.
3. Keep at least 12 testers joined for 14 days in a row. Invite 15 or more in case someone leaves.
4. Click **Apply for production** and answer Google's questions. The review usually takes up to 7 days.
5. When Google approves it, create a production release.

## Good to know

- **Back up first.** Uninstalling Trackit deletes its data. Use **More > Settings > Export backup**, and keep the file private because it isn't encrypted.
- **Older test apps are separate.** Versions 1.0 to 1.3 use a different package name. Move your data with a backup, then uninstall the old one so payments aren't recorded twice.
- **APK and Play Store versions don't mix.** An APK built with the `preview` profile can't be installed over the Play Store version.
- **Privacy policy changes need two updates:** `src/privacy.js` in the app, and the public page in the `trackit-privacy` repo.
