# Trackit

An editable Expo SDK 54 / React Native reconstruction based on the supplied Trackit APK. This is not the exact original source tree, and it does not include the latest separately published Expo update.

## Run

Requires Node.js 20.19.4 or later (Node.js 22 LTS recommended).

```sh
npm ci
npm start
```

Use `npm run web` for the browser preview. Automatic payment capture uses a custom Android module, so it works only in an installed APK, not in the browser or Expo Go.

```sh
npx eas-cli build --platform android --profile preview
```

The APK build requires your Expo login, EAS project setup, and signing configuration. It is a cloud operation subject to Expo's build limits.

The Android package is `com.trackit.app.recovered`, deliberately separate from the original `com.trackit.app`. The two apps can coexist; the reconstruction does not automatically read the original app's private database.

## Features

- Payment capture: `modules/payment-listener` reads payment app and bank message notifications after the user allows notification access. Matching alerts wait in a queue on the phone.
- Sorting: quick settle, split the total equally or by percent, or sort one by one.
- Group expenses: spending counts only the user's share; Group spend shows the full bill.
- Daily amount: (salary - savings - bills - other spending before today) / days left. It appears when the app is opened with nothing to sort, with a message based on how fast the month's money is being spent.
- AI insights: copies a spending summary and question, then opens ChatGPT or Gemini in a secure browser tab over the app. The user signs in with their own account, pastes and sends. Free accounts work, and no API key is needed.
- Goals, a 48-hour want list, repeating payments, backups, and light, dark or device theme.

## Recovery Status

- Recovered directly: original SQLite schema, app identity/version/SDK evidence, route and function names, category names/icons/colors, bucket names, and decoded behavior references.
- Rebuilt rather than recovered: every screen, the notification listener and the AI feature.
- Not recovered: SMS inbox access, voice recording/transcription, the original cloud backend, exact component source, TypeScript types, comments, source maps, and signing credentials.

The APK contains compiled Hermes bytecode, not the original JavaScript/TypeScript project. Decompiled pseudocode is supporting evidence, not executable original source. Recovery tools and raw evidence are intentionally outside this clean app folder.

## Data

Android cloud backup is turned off, so data stays on the phone unless the user exports a backup or pastes a summary into an AI chat.

Native builds use SQLite with the recovered schema; the web preview uses browser local storage. New transaction history starts empty. The APK does not contain your installed phone's financial database.

Backup files use the new `trackit-recovered-v1` JSON format and contain unencrypted financial data. Store them privately. Import validates the file, then replaces the reconstructed app's local state. Backups from an unknown original format are not automatically supported.

SMS-text imports use the import time as their transaction date. Original SMS parsing was only partially recoverable; the reconstructed parser is intentionally conservative and is not guaranteed to recognize every bank's message format.

## Checks

```sh
npm test
npm run check
```

Tests cover amounts, month boundaries, message reading, duplicate alerts, sorting and splits, group shares, the daily amount, AI data sharing, backups, and SQLite rollback. Payment capture has not been tested on a phone yet.