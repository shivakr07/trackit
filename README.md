# Trackit Recovered

An editable Expo SDK 54 / React Native reconstruction based on the supplied Trackit APK. This is not the exact original source tree, and it does not include the latest separately published Expo update.

## Run

Requires Node.js 20.19.4 or later (Node.js 22 LTS recommended).

```sh
npm ci
npm start
```

Use `npm run web` for the browser preview. For Android, use an Expo Go version compatible with SDK 54 or create an APK with the preview profile below. A current Expo Go release may no longer support SDK 54.

```sh
npx eas-cli build --platform android --profile preview
```

The APK build requires your Expo login, EAS project setup, and signing configuration. It is a cloud operation subject to Expo's build limits. No cloud build or deployment was performed during recovery.

The Android package is `com.trackit.app.recovered`, deliberately separate from the original `com.trackit.app`. The two apps can coexist; the reconstruction does not automatically read the original app's private database.

## Recovery Status

- Recovered directly: original SQLite schema, app identity/version/SDK evidence, route and function names, category names/icons/colors, bucket names, and decoded behavior references.
- Reconstructed and working locally: manual transactions, category editing/deletion, SMS-text import with duplicate detection, monthly totals, bucket setup, goals/deposits/pause/resume, a 48-hour want list, backup export/import, and navigation.
- Partial replacements: recurring-payment estimates, achievement counters, and a savings overview. These are not full restorations of the original subscriptions, investments, or achievement implementations.
- The budget assistant is deterministic local Q&A, not the original Groq AI service. It sends no financial data to a server.
- Not recovered: automatic SMS inbox access, Android notification-listener bridges, voice recording/transcription, original cloud backend, AI tools/actions, exact component source/layouts, TypeScript types, comments, source maps, and signing credentials.

The APK contains compiled Hermes bytecode, not the original JavaScript/TypeScript project. Decompiled pseudocode is supporting evidence, not executable original source. Recovery tools and raw evidence are intentionally outside this clean app folder.

## Data

Native builds use SQLite with the recovered schema; the web preview uses browser local storage. New transaction history starts empty. The APK does not contain your installed phone's financial database.

Backup files use the new `trackit-recovered-v1` JSON format and contain unencrypted financial data. Store them privately. Import validates the file, then replaces the reconstructed app's local state. Backups from an unknown original format are not automatically supported.

SMS-text imports use the import time as their transaction date. Original SMS parsing was only partially recoverable; the reconstructed parser is intentionally conservative and is not guaranteed to recognize every bank's message format.

## Checks

```sh
npm test
npm run check
```

Tests cover amount validation, month boundaries, cent-accurate totals, SMS parsing, backup validation, and SQLite transactions/rollback. Browser workflows were checked at 390px and 1440px widths. Native device installation has not been tested.