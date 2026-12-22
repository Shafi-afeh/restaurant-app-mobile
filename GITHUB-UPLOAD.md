# RescueBite — GitHub & exam checklist

✅ **Repo:** https://github.com/Moh-Shafi/rescue-bite — همه‌ی فایل‌ها پوش شدن (branch `main`, یک کامیت تمیز).

## وضعیت

| چیز | وضعیت |
|---|---|
| سورس کامل (`src/`, `server/`, configs) | ✅ روی main |
| اسم اپ | ✅ RescueBite (`app.json` → name/slug/scheme, `package.json`, README) |
| `eas.json` — `preview` profile با `buildType: apk` | ✅ |
| `docs/LOGIC-FLOW.pdf` — ۸ صفحه مستند logic flow (نیاز مازول ۵) | ✅ روی ریپو |
| مستندات معماری (`archify-output/` — ۵ HTML + ۳ SVG) | ✅ توی README embed شدن |

## بیلد APK برای QR کد

```bash
npx eas-cli login
npx eas-cli build -p android --profile preview
```

لینک دانلود APK که EAS می‌ده رو توی ارائه به‌صورت QR بذار (qr-code-generator.com).

## چک‌لیست تحویل

- [ ] ویدیوی showcase ≤ ۱ دقیقه
- [ ] ارائه ≤ ۴ دقیقه + QR کد دانلود APK
- [ ] لینک ویدیو و PPT توی شیت ثبت بشه
- [ ] دموی زنده: `npm install` → `npm run server` → `npx expo start`

## ⚠️ مهم — امنیت توکن

توکن گیت‌هابت توی چت به‌صورت متن ساده پست شده → الان لو رفته. بعد از اتمام کار:

1. برو https://github.com/settings/tokens
2. توکن `ghp_ddaH…` رو **Revoke** کن
3. اگه لازم داشتی یه توکن جدید بساز
