# Placement Revision Hub

A multi-user placement preparation and personalized revision web application.

## Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Backend**: Node.js, Express 5, TypeScript, Prisma ORM, PostgreSQL, JWT + Cookie Auth, Zod

## Core Concepts (Initial Setup)

- **Multi-user accounts**: Each student registers/logs in to their own isolated revision workspace.
- **Fixed core placement sections**: Common placement subjects (`DSA`, `SQL`, `Operating Systems`, `Computer Networks`, `OOP`, `Machine Learning`, `Deep Learning`, `Resume`) are available to every user out of the box.
- **Custom personalized sections**: Students can create, rename, and organize their own study sections (e.g. `System Design`, `React`, `HR Prep`) and set target goals.
- **Revision workflow**: Add questions and answers, reveal/hide answers while practicing, edit entries, and lock/master questions for focused revision.

## Local Setup

1. Copy `server/.env.example` to `server/.env` and configure `DATABASE_URL` and `JWT_SECRET`.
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
