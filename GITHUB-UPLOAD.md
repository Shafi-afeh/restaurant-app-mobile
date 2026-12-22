# راهنمای آپلود روی GitHub — FoodRescue

همه چیز آماده و commit شده. فقط این دستورها رو به‌ترتیب توی ترمینال داخل پوشه‌ی پروژه
(`D:\ifm\FoodRescueApp-main`) کپی‌پیست کن.

## مرحله ۱ — ریپو بساز و وصل کن

اول توی github.com یه ریپوی خالی بساز (مثلاً `foodrescue-app` — بدون README، بدون .gitignore).
بعد آدرسش رو جای `<YOUR-GITHUB-URL>` بذار:

```bash
git remote set-url origin https://github.com/<USERNAME>/<REPO>.git
```

> اگه `remote origin already exists` یا خطای دیگه‌ای دیدی، اول این رو بزن:
> `git remote remove origin` بعد دوباره دستور بالا.

## مرحله ۲ — پوش کن

```bash
git push -u origin master
```

اگه شاخه‌ات main بود:

```bash
git branch -M main
git push -u origin main
```

## چه چیزهایی روی گیت‌هاب می‌ره (۱۰۲ فایل — خودکار اضافه شده)

| پوشه | محتوا |
|---|---|
| `src/` | کل سورس اپ — screens، stores، services، hooks، utils، types |
| `server/` | سرور sync (Node + WebSocket، پورت 8082) |
| `archify-output/` | مستندات معماری تعاملی — ۵ HTML + ۳ SVG (توی README لینک و رندر می‌شن) |
| `docs/` | اسکرین‌شات‌ها + `LOGIC-FLOW.pdf` (نیاز مازول ۵ — ۸ صفحه) |
| `assets/` | آیکن‌ها و splash جدید |
| `README.md` | مستند اصلی + دیاگرام‌های embed شده |
| `app.json`, `eas.json`, `package.json`, `tsconfig.json`, `eslint.config.js` | کانفیگ‌ها |
| `.gitignore` | شامل exclude برای `.agents/` و `.archify/` (ابزار محلی، لازم نیست بره بالا) |

## مرحله ۳ — APK برای QR کد (نیاز امتحان)

```bash
npx eas-cli login
npx eas-cli build -p android --profile preview
```

بعد از اتمام بیلد، EAS یه لینک دانلود APK می‌ده → اون رو توی PPT به‌صورت QR بذار
(از qr-code-generator.com یا slide با افزونه‌ی QR).

## چک‌لیست تحویل امتحان

- [ ] سورس روی GitHub = نسخه‌ی ارائه‌شده ✅ (این کامیت‌ها)
- [ ] APK دانلودشدنی + QR توی ارائه
- [ ] ویدیوی showcase ≤ ۱ دقیقه
- [ ] ارائه ≤ ۴ دقیقه + QR
- [ ] لینک ویدیو و PPT توی شیت ثبت بشه
- [ ] `docs/LOGIC-FLOW.pdf` روی ریپوست ✅

## اگه خواستی بعداً مستندات Archify رو بازتولید کنی

```bash
node .agents/skills/archify/bin/archify.mjs finalize architecture .archify/architecture-ySgOD8/candidate.json archify-output/foodrescue-system.html --quality showcase --repo-root .
```
