<img src="assets/icon.png" width="72" alt="Trackit icon">

# Trackit

Trackit is an Android expense tracker that tells you how much you can spend today. It picks up payment alerts from your notifications, helps you sort them in a few taps, and keeps everything on your phone.

| Home | Sort payments | Daily amount |
| :---: | :---: | :---: |
| <img src="docs/home.png" width="240" alt="Home screen showing the amount free to spend today and recent payments"> | <img src="docs/sort.png" width="240" alt="Three new payments grouped by category, ready to settle"> | <img src="docs/today.png" width="240" alt="Popup showing how much is free to spend today"> |

| Insights | Activity | Plan with AI |
| :---: | :---: | :---: |
| <img src="docs/insights.png" width="240" alt="Monthly spending split by category and by day"> | <img src="docs/activity.png" width="240" alt="Payments grouped by day with daily totals"> | <img src="docs/ai.png" width="240" alt="Monthly plan and the Ask ChatGPT and Ask Gemini buttons"> |

<details>
<summary>Dark theme</summary>
<br>
<img src="docs/home-dark.png" width="240" alt="Home screen in the dark theme">
</details>

Screenshots show the browser preview with sample data.

## What it does

- **Finds payments for you.** With notification access, Trackit reads alerts from payment apps and bank messages and works out whether money was spent or received. You can also add payments by hand or paste a bank message.
- **Sorts them quickly.** Settle everything at once, split the total by category, or go one by one. Trackit remembers the category you chose for a person or shop and suggests it next time.
- **Fits your categories.** Add your own when the built-in ones don't suit you.
- **Shows what's free to spend today.** (Salary - savings - bills - other spending before today) / days left in the month.
- **Handles group bills.** Only your share counts as spending. Group spend keeps the full amount.
- **Explains your spending.** See 1 or 2 weeks, 1, 3 or 6 months, or a year, by category and over time. Plan by week, month or year.
- **Starts when you want.** Track from today, a new month, a new year or any date, or reset and begin again.
- **Plans with ChatGPT or Gemini.** Trackit copies a summary and opens the chat for you to paste. A free account works, and no API key is needed.
- **Helps you save.** Set goals, wait 48 hours before buying something you want, and spot repeating payments.

## Privacy

- Your data is stored on your phone. There is no Trackit account, server, ads or analytics.
- Only alerts that look like payments are saved, and their message text is erased after it is read.
- AI chats see only what you paste. Your own name is never included, and shop names are hidden unless you share them.
- Android cloud backup is off. Backup files you export are not encrypted, so keep them private.

## Run it

Requires Node.js 20.19.4 or later (Node.js 22 LTS recommended). Built with Expo SDK 54 and React Native.

```sh
npm ci
npm start
```

Use `npm run web` for the browser preview. Automatic payment capture uses a custom Android module, so it works only in an installed APK, not in the browser or Expo Go.

```sh
npx eas-cli build --platform android --profile preview
```

The APK build requires your Expo login, EAS project setup, and signing configuration. It is a cloud operation subject to Expo's build limits.

## About this version

This is a rebuild of an earlier Trackit app whose source code was lost. The database layout, categories and app identity were recovered from its APK; every screen, the notification listener and the AI feature were written again.

The Android package is `com.trackitapp.expenses`, so it installs beside earlier test builds (`com.trackit.app.recovered`) and the original `com.trackit.app`, and cannot read their data. Use a backup to move data from an earlier test build. SMS inbox access, voice entry and the original cloud backend were not recovered.

## Data notes

Native builds use SQLite; the web preview uses browser local storage.

Importing a backup validates the file, then replaces everything in the app. Backups from the original app are not supported.

Pasted bank messages use the time of import as their date. The message reader is deliberately cautious and may not recognise every bank's format.

## Checks

```sh
npm test
npm run check
```

Tests cover amounts, month boundaries, message reading, duplicate alerts, sorting and splits, group shares, the daily amount, AI data sharing, backups, and SQLite rollback. Payment capture was confirmed on a phone with version 1.3.0.