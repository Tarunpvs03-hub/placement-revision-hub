# Placement Revision Hub

A multi-user placement preparation and personalized revision web application.

## Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons (deployed on **Vercel**)
- **Backend**: Node.js, Express 5, TypeScript, Prisma ORM, PostgreSQL, JWT + Cookie/Bearer Auth, Zod (deployed on **Render** + **Neon Postgres**)

## Core Concepts (Initial Setup)

- **Multi-user accounts**: Each student registers/logs in to their own isolated revision workspace.
- **Fixed core placement sections**: Common placement subjects (`DSA`, `SQL`, `Operating Systems`, `Computer Networks`, `OOP`, `Machine Learning`, `Deep Learning`, `Resume`) are available to every user out of the box.
- **Custom personalized sections**: Students can create, rename, and organize their own study sections (e.g. `System Design`, `React`, `HR Prep`) and set target goals.
- **Revision workflow**: Add questions and answers, reveal/hide answers while practicing, edit entries, and lock/unlock questions for focused revision.

## Local Setup

1. Copy `server/.env.example` to `server/.env` and configure `DATABASE_URL`, `DIRECT_URL`, and `JWT_SECRET`.
2. Install dependencies:
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```
3. Sync database & seed core sections:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
4. Start development servers:
   ```bash
   npm run dev
   ```

## Deployment (Vercel Frontend + Render Backend + Neon)

1. **Backend on Render** (Web Service, **Root Directory**: `server`, **Region**: Singapore):
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
   - **Env Vars**: `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `CLIENT_URL=https://<your-vercel-domain>`, `GOOGLE_CLIENT_ID=<your-google-oauth-client-id>`
2. **Frontend on Vercel** (**Root Directory**: `client`, **Framework Preset**: Vite):
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Env Vars**: `VITE_API_URL=https://<your-render-service>.onrender.com`, `VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>`
