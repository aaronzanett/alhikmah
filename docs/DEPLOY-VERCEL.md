# Deploying to GitHub, Vercel and Neon Postgres

This folder (`al-hikmah-deploy-vercel`) is the deployment copy of `al-hikmah`. It has its own GitHub repository and
deploys to Vercel, with the database on **Neon Postgres** (Vercel's built-in Postgres option, added from the Vercel
dashboard).

The code goes to GitHub. **The database does not:** it holds personal data and password hashes, so it is copied
straight from your computer to Neon in step 4, never committed.

Commands are for PowerShell, run from this folder.

---

## How the deployment works

| Piece | Where it runs |
| --- | --- |
| Website (Vite build in `dist/`) | Vercel's CDN |
| API (`server/`) | One Vercel Function at `/api/*`, region Singapore (`sin1`). Entry: `server/vercel.ts` |
| Database | Neon Postgres (pick the Singapore region) |
| Session clean-up | Vercel Cron, daily at 03:00 WIB, calling `/api/cron/daily` |

`npm run build:vercel` (`scripts/build-vercel.mjs`) builds all of this into `.vercel/output`, which Vercel deploys as
is. `vercel.json` tells Vercel to run that build command.

What changes on Vercel compared with running the server yourself:

- **No disk.** "Simpan di server" and the automatic daily backup are turned off and say so. Use **Unduh backup**, and
  rely on Neon's own backups (restore to any point in time, see Neon › Branches › Restore).
- **4.5 MB request limit.** Uploads larger than about 4.5 MB fail, although the app allows images up to 5 MB and
  documents up to 10 MB. A very large backup download may also fail.
- **Login rate limits** are kept per function instance. The account lockout after 5 wrong passwords is stored in the
  database and still applies everywhere.
- **Plan.** Vercel's free Hobby plan is for non-commercial use. A pesantren's live site should be on the Pro plan.

---

## 1. Create the GitHub repository

1. Open <https://github.com/new>.
2. Name it (this copy uses **alhikmah**), choose **Private**, and leave
   "Add a README", ".gitignore" and "license" **unticked**. It must start empty.
3. Click **Create repository**.

This folder's remotes are already set (change `origin` with `git remote set-url origin <url>` if you named the repo differently):

```powershell
git remote -v
```

- `origin` → `aaronzanett/alhikmah` (this copy pushes here)
- `original` → `aaronzanett/al-hikmah` (the original project, only for pulling updates)

## 2. Commit and push

```powershell
git add -A
```

```powershell
git status
```

Check the list: `.env`, `node_modules`, `dist`, `backups` and `.vercel` must **not** be in it (they are ignored).

```powershell
git commit -m "Vercel deployment setup"
```

```powershell
git push -u origin main
```

If Git asks you to sign in, use your browser or a GitHub personal access token.

## 3. Create the Vercel project and the database

1. Open <https://vercel.com/new>, sign in with GitHub, and **Import** `alhikmah`. If it isn't listed,
   click "Adjust GitHub App Permissions" and give Vercel access to the repository.
2. On the configure screen leave **Framework Preset: Other**. Don't change the build or output settings, because
   `vercel.json` sets them. Click **Deploy**.
   The first deployment builds, but the API answers with errors until steps 4–6 are done. That's expected.
3. In the project, open **Storage → Create Database → Neon (Serverless Postgres)**:
   - Region: **Singapore (ap-southeast-1)**.
   - Postgres version: the newest one offered.
   - Connect it to this project for **Production** and **Preview**.

   Vercel then adds `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` and similar variables to the project.
4. Open the database's **.env.local** / **Quickstart** tab and copy the value of **`DATABASE_URL_UNPOOLED`**. You need
   it in steps 4 and 5. Treat it like a password: don't paste it in chats or commit it.

## 4. Copy your local database to Neon

This uses the PostgreSQL 19 tools already installed on this computer. Run these lines in one PowerShell window.

```powershell
$pg = "C:\Program Files\PostgreSQL\19\bin"
```

```powershell
$local = ((Select-String -Path .env -Pattern '^DATABASE_URL=(.*)$').Matches[0].Groups[1].Value).Trim('"')
```

```powershell
$neon = Read-Host "Paste the Neon DATABASE_URL_UNPOOLED"
```

Export everything except login sessions (nobody should arrive already signed in):

```powershell
& "$pg\pg_dump.exe" --dbname $local --no-owner --no-privileges --exclude-table-data=sessions --file al-hikmah.sql
```

Load it into the new, empty Neon database:

```powershell
& "$pg\psql.exe" $neon -v ON_ERROR_STOP=1 --file al-hikmah.sql
```

Then delete the export, which contains personal data:

```powershell
Remove-Item al-hikmah.sql
```

The dump includes the `drizzle` migration history, so Neon is at the same schema version as your local database.

If `psql` stops on a line it doesn't recognise (usually a `SET ...` setting that only newer Postgres versions know):
1. In Neon, delete and recreate the database (or create a new branch) so it is empty again.
2. Open `al-hikmah.sql` and delete that one line.
3. Run the `psql` command again.

## 5. Replace the demo passwords on Neon

Your local data includes the seeded demo accounts (developer, super admin, wali, etc.) with the public demo
password. The deployed API refuses to serve anything (503) until they are changed. In the same PowerShell window:

```powershell
$env:DATABASE_URL = $neon; npm run db:secure-demo; Remove-Item Env:DATABASE_URL
```

It prints a new random temporary password for each demo account, **once**. Save them in a password manager. Each
account must choose its own password at its next sign-in. Disable the accounts you don't need in **Pengguna** later.

## 6. Set the environment variables

In Vercel: **Project → Settings → Environment Variables**. `DATABASE_URL` is already there from step 3. Add:

| Name | Value | Why |
| --- | --- | --- |
| `PAYMENT_WEBHOOK_SECRET` | a random value (see below) | Required in production |
| `ALLOW_SANDBOX_IN_PRODUCTION` | `true` | Only until a real payment gateway is connected. Payments are simulated and no money moves. Remove it when you add a real gateway (`docs/payment-gateway.md`). |
| `CRON_SECRET` | a random value | Protects the daily clean-up call. Vercel sends it automatically. |
| `APP_ORIGIN` | `https://your-domain` | **Only if you use a custom domain.** Without it, the project's `*.vercel.app` production address is used. |

Make a random value (run once per secret):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

You don't need to set `NODE_ENV`, `TRUST_PROXY`, `PORT`, `BACKUP_DIR` or `SEED_PASSWORD`. On Vercel the app always
runs as production and trusts Vercel's client-IP header. **Don't** add `NODE_ENV=production` yourself: it would make
the build skip the tools it needs.

## 7. Redeploy

Environment variables only apply to new deployments. Open **Deployments**, click the **⋯** menu on the latest one,
then **Redeploy**. Every later `git push` to `main` deploys automatically.

## 8. Check that it works

1. Open `https://<project>.vercel.app`. The homepage should show your statistics, programs, news and gallery.
2. Open `https://<project>.vercel.app/api/collections/home-stats`. You should see JSON data, not an error.
3. Go to `/login/admin` and sign in with `developer@pesantren.id` and the temporary password from step 5. You are
   asked to set a new password; then the dashboard opens with your data.
4. In Vercel, **Settings → Cron Jobs** should list `/api/cron/daily`.
5. If something fails, look at **Project → Logs**. The first error line usually names the cause.

## Troubleshooting

| What you see | Cause and fix |
| --- | --- |
| GitHub Actions: server tests fail with `DATABASE_URL ... received undefined` | Fixed in `server/env.ts`: under Vitest the URL may be missing. The API tests skip without `TEST_DATABASE_URL`. |
| API returns 500, logs say `DATABASE_URL is required` | The database isn't connected to this environment, or you didn't redeploy after adding it (step 7). |
| Logs mention `PAYMENT_PROVIDER` / sandbox, or `PAYMENT_WEBHOOK_SECRET is required` | Add the variables from step 6, then redeploy. |
| 503 "akun demo masih memakai kata sandi bawaan" | Run step 5 against the Neon database. The site recovers within a minute. |
| Saving anything returns 403 "Origin tidak diizinkan" | You're using an address other than the production one (e.g. a custom domain). Set `APP_ORIGIN` to exactly that address (with `https://`, no trailing slash) and redeploy. |
| Login works, but pages show no data | The data wasn't copied. Repeat step 4 on an empty database, then step 5. |
| Build fails during `npm install` | Open the build log. If Vercel used Bun, check that `vercel.json` still contains `"installCommand": "npm install"`. |
| Upload fails for large files | Vercel's 4.5 MB request limit. Compress the image or PDF. |

## Later: updating the site

- **Code changes:** commit and `git push`. Vercel deploys automatically.
- **Schema changes** (new migration in `server/db/migrations`): apply it to Neon **before** pushing code that needs it:

  ```powershell
  $env:DATABASE_URL = Read-Host "Neon DATABASE_URL_UNPOOLED"; npm run db:migrate; Remove-Item Env:DATABASE_URL
  ```

- **Updates from the original project:** `git fetch original`, then merge or cherry-pick what you need.
- **Real payments:** connect a gateway (`docs/payment-gateway.md`), set its keys and `PAYMENT_PROVIDER`, remove
  `ALLOW_SANDBOX_IN_PRODUCTION`, and register `https://<domain>/api/payments/webhooks/<provider>` as the webhook URL
  at the provider.
