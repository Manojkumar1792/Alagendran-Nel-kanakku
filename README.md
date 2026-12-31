# S.P.S · நெல் கணக்கு · Nel Kanakku

Paddy Trade Ledger — a simple Tamil + English ledger app for paddy (nel) trade:
money received, money sent / expenses, person-wise accounts, paddy bag stock,
and daily / monthly reports. Big fonts and big buttons, made for easy mobile use.

## Features

- Tamil (default) / English language toggle — every label in both languages
- Add money IN: who it came from, amount, date, category, note, cash/UPI/bank
- Add money OUT / expense: who it was sent to, amount, date, category
  (paddy purchase, transport, labour, mill, other), note, cash/UPI/bank
- Home: today's in/out, total balance, this month in/out, recent entries (delete option)
- People: person-wise received, sent and net; tap a person to see their entries
- Stock: paddy bags in/out with kg, current stock
- Report: daily / monthly / all-time summary, expenses by category,
  copy WhatsApp report text, download JSON backup
- Data is stored in the phone/browser localStorage (no server, no login).
  Use the backup download in Report regularly to keep a copy.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy (Vercel, same as Madurai Super Kings app)

1. Push this folder to a GitHub repository (e.g. `nel-kanakku`).
2. Go to https://vercel.com/dashboard → **Add New → Project**.
3. Select the repository → **Deploy** (framework preset: Vite, no settings to change).
4. You get a link like `https://nel-kanakku.vercel.app` — share it on WhatsApp.
5. On the phone, open the link in Chrome → menu → **Add to Home screen**
   so it opens like an app.

`vercel.json` already contains the SPA rewrite, so direct links work.

Note: entries are saved per phone/browser. If the phone is changed or browser
data is cleared, entries are lost unless a backup JSON was downloaded first.
