# Boarding Core

> **Deployment copy.** This repository is the Vercel deployment of the original `al-hikmah` project. To put it online (GitHub → Vercel → Neon Postgres), follow [docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md).

I want to build a web-based Islamic boarding school (Pesantren) management system named BoardingCore that is designed for one institution but capable of managing multiple branches. Each branch can manage its own operational data such as students, rooms, classes, finances, and transactions. The system should support multiple user roles including Super Admin, Branch Admin, Treasurer, Academic Staff, Dormitory Supervisor, and Student Guardians (Parents), each with different access permissions.

The system must provide a student management module where administrators can manage student data including student ID (NIS), name, gender, birth date, admission year, and status. Each student is connected to a guardian account so parents can log in and monitor their child’s information. Students can also be assigned to classes and dormitory rooms, allowing the institution to manage both academic and residential data in an organized way across different branches.

The platform should also include an academic module where staff can manage subjects, student grades, and attendance records. Grades are recorded per subject and semester, while attendance tracks daily presence such as present, sick, permitted leave, or absent. In addition, the system should support student discipline records, where staff can log violations, assign penalty points, and store descriptions of incidents. A student leave request system should also exist where supervisors can approve or reject leave permissions.

For dormitory management, the system must support room management with capacity limits, allowing administrators to assign and monitor which students stay in each room. The system should also include an inventory module to track items owned by the institution such as furniture, books, or dormitory equipment. Inventory items can be distributed to students and tracked in the system.

A key component of the system is the financial and payment management module. Administrators can create payment categories such as monthly tuition (SPP), meal fees, books, or other incidental payments. For recurring payments like monthly tuition, the system should be able to automatically generate monthly bills for each student with details such as amount, discount (if applicable), total payable amount, due date, and payment status.

The platform must integrate with a payment gateway to allow guardians to pay bills online using methods such as e-wallets, virtual accounts, or bank transfers. Each payment transaction should generate a unique order ID, store the payment method, total amount, and transaction status. When a payment is completed, the payment gateway will send a callback to automatically update the bill status to paid without manual verification.

The business model of this system uses a micro-fee per transaction. For example, if the tuition fee is 600,000 IDR, the guardian may pay around 600,500 to 600,900 IDR, where the base amount goes to the institution and the small additional amount becomes the platform’s service fee. The system should log all micro-fee transactions so the platform owner can track total revenue generated from payments.

The platform should also include expense management, allowing administrators to record operational spending such as food supplies, dormitory expenses, or other institutional costs. Financial dashboards should display summaries such as total income from student payments, total expenses, and financial balance within selected time periods.

Additionally, the system should support student savings accounts, where the institution can manage deposits and withdrawals made on behalf of students. Each transaction should be recorded and the student’s balance should update automatically. Guardians should also be able to view their child’s savings balance from their portal.

Finally, the system should provide a dashboard interface that displays key statistics such as total students, guardians, branches, monthly bills, paid vs unpaid payments, and financial charts. The user interface should be clean, modern, and easy to use for school administrators who may not have strong technical backgrounds.

Overall, the platform is designed to become a complete operational management system for Islamic boarding schools, integrating student management, dormitory management, academic records, financial tracking, and automated digital payments while generating revenue through small transaction-based micro fees.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b1eda6fb-74ab-4fd3-8d42-1fc328dc7331).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Requires Node.js 22+ and PostgreSQL 15+ running locally.

### First-time setup

```sh
npm install
cp .env.example .env          # then put your Postgres password in DATABASE_URL
npm run db:create          # creates the database(s) named in .env
npm run db:migrate            # create the tables
npm run db:seed               # branches + demo accounts
npm run db:seed:data          # starting data for every module (only fills empty modules)
npm run db:link               # link records by id (subjects, programs, children), fix old data; safe to repeat
```

For the daily automatic backup, set `BACKUP_ENCRYPTION_KEY` (and optionally `BACKUP_DIR`) in `.env`; see
`docs/BACKUP.md`. `npm run db:link -- --dry` shows what the repair would change without saving.

### Everyday

```sh
npm run dev        # web on http://localhost:8080 + API on http://localhost:3001/api (dev:web / dev:server run one)
npm run check      # strict typecheck + lint (0 warnings) + tests
npm run build
```

After changing `server/db/schema.ts`, run `npm run db:generate` (writes a migration to `server/db/migrations`)
and `npm run db:migrate`. `npm run db:studio` opens a database browser.

Server integration tests run only when `TEST_DATABASE_URL` is set; that database is wiped on every run.

### Status: on the backend (batches 1–3 and settings done)

- **Done — server, database, real login.** Node + [Hono](https://hono.dev) API in `server/`, PostgreSQL via
  [Drizzle ORM](https://orm.drizzle.team). Passwords are hashed with Argon2id; sessions are httpOnly cookies backed by
  the `sessions` table (8 h max, 30 min idle, lockout after 5 failed attempts). Staff sign in on `/login/admin`,
  wali/santri on `/login` (email, or NIS for santri). Demo accounts are listed on the login pages in development; their
  password is `SEED_PASSWORD` in `.env`.
- **Done — module data in PostgreSQL.** The 46 modules that used to live in localStorage (santri, absensi, tahfidz,
  kedisiplinan, perizinan, klinik, kunjungan, guru, honorarium, tagihan, uang saku, notifikasi, pesan, audit, UU PDP,
  backup and all website content) are stored in the `records` table and served by `/api/collections/:module`.
  Access rules per module live in `src/lib/collections.ts` and are enforced by the server: the module permission
  for reading/changing, staff limited to their own branch (Super Admin sees all), wali/santri limited to their own
  santri and to the few changes the portals allow, and an append-only audit log. Pages still use
  `useStore(store)` / `store.set(...)`; the store loads from and saves to the API (only changed records are sent).
  `npm run db:seed:data -- --force` resets every module to the bundled starting data.
- **Done — batch 3, the remaining pages.** Branches and user accounts (real logins: create, change role/branch,
  reset password, deactivate) live in their own tables; classes, subjects, rooms, inventory, wali, grades, payments,
  expenses, savings, news, gallery, contact info, contact messages and PSB registrations are database modules too.
  The public news, gallery and contact pages read published content from the database; the website contact form and
  the PSB registration form save real submissions (visitors can submit but never read them; 5 per 10 minutes per
  visitor). The wali and santri portals show the signed-in santri's own attendance, bills, savings, grades (with class
  rank computed on the server), schedule and profile.

- **Done — settings.** Site logo, name and tagline, theme colour, maintenance mode (signed-in staff still see the site,
  with a banner), footer text and social links, system options, PSB schedule/requirements/costs/registration fee,
  PSB status steps, dropdown option lists, report-card layout and templates, and the tutorial content are stored in
  the database (`src/data/settingsData.ts`, `src/data/registrationData.ts`). Only personal conveniences stay in the
  browser: the active-branch choice, tutorial reading progress, and a first-paint copy of the logo/theme.

**Not real yet:** the payment gateway (simulated), stored PSB documents (only their checklist is saved), and the
platform billing figures on the Settings page.

### Modules

- **Akademik:** kelas, mapel, nilai, rapor, absensi (kelas / apel asrama / shalat berjamaah), tahfidz, guru & jadwal, tutup tahun ajaran, alumni
- **Kesantrian:** kedisiplinan & surat peringatan, perizinan/kepulangan, klinik, kunjungan & buku tamu
- **Asrama:** kamar, inventaris
- **Keuangan:** tagihan (+ generate bulanan), pembayaran & micro-fee, pengeluaran, tabungan, uang saku + kartu QR, honorarium guru
- **Komunikasi:** notifikasi WhatsApp/email/push, pesan wali–musyrif
- **Sistem:** log audit, backup, pelindungan data (UU PDP)
- Portal wali & portal santri · website publik

### Where things are

| Path | What |
|---|---|
| `src/lib/finance.ts`, `src/lib/pesantren.ts` | Pure business rules (billing, fees, savings, pocket money, honorarium, tahfidz, discipline, leave) — unit-tested |
| `server/` | API server: `app.ts` routes, `auth.ts` sessions & permissions, `db/schema.ts` tables, `db/migrations/` SQL |
| `src/lib/api.ts` | Frontend API client (`/api`, proxied to the server by Vite in development) |
| `src/lib/collections.ts` | Which modules are in the database and who may read/change them |
| `src/lib/store.ts`, `src/data/*` | Module stores (load/save through the API) and their bundled starting data |
| `src/contexts/BranchContext.tsx` | Active branch scope used by every list |
| `src/lib/audit.ts` | Audit trail |
| `docs/BACKUP.md`, `docs/UU-PDP.md` | Backup runbook and compliance checklist |
