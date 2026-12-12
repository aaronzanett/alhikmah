# UU PDP (UU No. 27/2022) compliance checklist

Status legend: ✅ implemented in UI · 🟡 UI/mockup only — needs backend enforcement · ⬜ organisational task

## Lawful basis & consent
- ✅ Registration form collects explicit, purpose-specific consent from the parent/guardian (required processing + optional WhatsApp + optional photo publication) — `RegistrationForm.tsx`
- ✅ Guardians can view and withdraw optional consents — Portal → Privasi & Data
- ✅ Consent records with who/when/channel — Admin → Pelindungan Data → Persetujuan
- 🟡 Consent must be stored server-side and checked before sending WhatsApp / publishing photos

## Data-subject rights (Pasal 5–13)
- ✅ Guardians submit access / correction / deletion / restriction / portability requests from the portal
- ✅ Admin queue with 3×24-hour SLA countdown and resolution log
- ✅ Self-service data export (JSON) for portability
- 🟡 Deletion must cascade to all tables and be reflected in backups at expiry

## Data minimisation & security
- ✅ Phone, email, NIK masked in tables (Guardians, Visitors, Alumni); revealing is audited
- ✅ Health data access limited to clinic/musyrif roles; labelled as specific data
- ✅ Branch isolation: non-super-admin users only see their branch
- ✅ Guardian/student portals read only the linked child's records
- ✅ Session expiry (8 h) + 30-minute idle logout; forged localStorage sessions rejected
- 🟡 **All of the above must be enforced server-side** (Postgres row-level security per branch/role/child). Client-side checks are UX only.
- 🟡 TLS, encrypted backups (workflow ready), secrets management

## Accountability
- ✅ Append-only audit log for grades, finance, discipline, leave, sensitive-data views, backups
- ✅ Record of processing activities (Pasal 31) and retention policy table
- ✅ Breach/incident log with 3×24-hour notification reminder (Pasal 46)
- 🟡 Audit log must be written by database triggers into an append-only table
- ⬜ Appoint a Data Protection Officer (Pasal 53) and publish contact (placeholder `dpo@pesantren.id`)
- ⬜ Have the privacy policy (`/privacy`) reviewed by legal counsel before publishing
- ⬜ Data processing agreements with payment gateway, WhatsApp provider, cloud host
- ⬜ Staff training on handling santri data; annual review of retention and access
