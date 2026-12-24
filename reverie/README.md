# Reverie — Your Personal Portfolio of Thoughts

> *A little piece of you.*

Reverie is a responsive, mobile-first editorial web application built for Instagram bio links. Every user receives a personal profile (`/@username`) featuring a circular portrait, bold serif display name, short bio, social links, seven curated aesthetic themes, published thoughts with distraction-free reading, reactions, moderated anonymous notes, and privacy-first analytics.

---

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons, React Router v6
- **Rich Text & Safety:** TipTap Editor, DOMPurify HTML sanitization, React Hook Form + Zod
- **Analytics & Sharing:** Recharts, `qrcode.react`
- **Backend:** Supabase (PostgreSQL, Row Level Security, Authentication, Storage)
- **Production Container:** Multi-stage Node 20 -> Nginx 1.27 Alpine `Dockerfile` (ARM64 & AMD64 compatible, ready for Coolify)

---

## 1. Local Development Setup

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY inside .env
npm run dev
```

Open `http://localhost:5173`.

---

## 2. Supabase Configuration (Cloud OR Self-Hosted on Coolify)

You can use either **Supabase Cloud** (free tier at supabase.com) or **Coolify's 1-click Supabase** service on your server:

1. Create a new Supabase project.
2. Open **SQL Editor** in Supabase and run the entire contents of:
   ```
   supabase/migrations/001_initial_schema.sql
   ```
   This creates:
   - Tables: `profiles`, `articles`, `messages`, `reactions`, `article_views`, `profile_views`, `bookmarks`
   - Automatic user profile trigger (`handle_new_user`) for email and Google OAuth signups
   - Rate-limiting trigger for anonymous notes
   - Password hashing/verification RPCs for optional password-protected thoughts
   - Secure `delete_own_account()` RPC
   - Complete Row Level Security (RLS) policies on every table
   - Storage buckets (`avatars` and `covers`) with owner-only write policies
3. In **Authentication -> URL Configuration**:
   - Set **Site URL** to your live URL (e.g., `http://reverie.193.122.53.200.sslip.io` or `https://yourdomain.com`).
   - Add Redirect URLs:
     - `https://yourdomain.com/dashboard`
     - `https://yourdomain.com/reset-password`
     - `http://localhost:5173/dashboard`
4. *(Optional)* In **Authentication -> Providers -> Google**, add your Google OAuth Client ID and Secret.
5. Copy **Project URL** and **anon public key** from **Project Settings -> API** (never expose the `service_role` key).

---

## 3. Deploying on Coolify (ARM64 / Ubuntu)

1. Push this repository to GitHub (public or private).
2. In Coolify, go to **Projects -> Your Project -> + New Resource -> Public/Private Repository**.
3. Select **Build Pack: Dockerfile** (Coolify automatically detects the included `Dockerfile` and `nginx.conf`).
4. Set **Ports Exposes** to `80`.
5. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = your Supabase URL *(check **Build Variable**)*
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key *(check **Build Variable**)*
   - `VITE_SITE_URL` = your live Coolify domain *(check **Build Variable**)*
6. Under **Domains**, set your `sslip.io` link or custom domain (e.g., `https://reverie.yourdomain.com`).
7. Click **Deploy**.

Because `nginx.conf` includes SPA fallback routing (`try_files $uri $uri/ /index.html;`), direct Instagram bio visits to `/@username` and `/@username/slug` resolve cleanly with zero 404s.

---

## Seven Curated Themes Included

1. **Vanilla Dreams** — Warm cream, subtle paper grain, espresso serif ink
2. **Midnight** — Deep indigo navy, moonlight typography, subtle starfield
3. **Lavender Haze** — Soft violet mist, calming plum ink
4. **Forest Mind** — Botanical sage linen, pine typography
5. **Rose Letters** — Blush stationery, burgundy ink
6. **After Hours** — Obsidian charcoal monochrome dark editorial
7. **Golden Hour** — Warm sunlit peach, amber accents, roasted umber text
