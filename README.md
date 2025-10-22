# Loyalty Points Web App (Supabase)

A minimal web app that lets users sign up, sign in, and manage a loyalty points balance with transaction history, using Supabase Auth, Row Level Security, and SQL RPC functions.

## Quick start

1. Create a Supabase project.
2. Copy `env.example.js` to `env.local.js` and fill `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
3. Open Supabase SQL editor and run `supabase.sql` from this repo.
4. Serve this folder with any static server (or open `index.html`).

## Features

- Email/password auth (Supabase v2 JS)
- Points balance and recent transactions
- Atomic earn and redeem with server-side checks
- Realtime updates when new transactions are inserted

## Notes

- Do not commit real secrets. `.gitignore` excludes `env.local.js`.
- You can customize UI in `assets/styles/styles.css`.
