# QORVEX

QORVEX — React, TypeScript va Vite asosidagi bilimni baholash platformasi.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Supabase

Frontend faqat quyidagi brauzer-safe qiymatlardan foydalanadi:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Service-role key, secret key yoki database parolini hech qachon `VITE_*` qiymatlariga joylamang. QORVEX Supabase loyihasida Auth va jadvallar mavjud. Practice sahifasi lokal demo bo‘lib, rasmiy imtihon bahosi hisoblanmaydi. Tashkilot imtihonlarini ishga tushirishdan oldin mavjud server-side RPC va RLS siyosatlarini tekshirish zarur.

## Vercel

Repository root loyiha papkasi. Framework: Vite. Build command: `npm run build`. Output directory: `dist`. `vercel.json` SPA yo‘llarini `index.html` ga yo‘naltiradi.

## Xavfsizlik

Faqat publishable key brauzerga yuboriladi. Service-role yoki database maxfiy qiymatlari frontend bundle ichiga kiritilmasligi kerak. Production imtihonlaridan oldin mustaqil xavfsizlik auditi, MFA, rate limiting, backup tiklash va yuklama sinovlari zarur.


## Product architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the architecture decisions, delivery phases, acceptance gates and implementation boundaries derived from the QORVEX master brief.


## Working examination MVP

The connected Supabase project now supports organization self-onboarding, admin/teacher exam authoring, student exam listing, server-created attempts, revision-checked answer saves, server-side grading, and result display. See [docs/SUPABASE.md](docs/SUPABASE.md) for the live database contract and security boundaries.

The frontend build has been deployed to a Vercel preview. Authentication and exam flows still need an end-to-end test using real admin, teacher, and student accounts before production use.
