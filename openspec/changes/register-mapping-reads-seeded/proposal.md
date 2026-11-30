# Proposal: register-mapping-reads-seeded

## Why

dossiq admin-settings-tabs 2.3 (re-measured 30 Nov 2026 after dossiq#7566): `#system` is still +315 / +391 ms over the
settings floor. What is left in its first burst includes OpenRegister's `registers` and `registers/{id}/schemas`,
read by `CnRegisterMapping` in the Configuration card, which sits above the fold. The page's PHP form already
bootstraps once and seeds its settings reads (`seedSettingsReads`, settings-reads-seeded-from-the-page), but
`CnRegisterMapping` reads with a bare `fetch`, so a seed for those two paths is never used.

## What changes

- `CnRegisterMapping` reads the register list and a register's schemas (and the `?_extend[]=schemas` fallback)
  through `sharedSettingsRead`. A page that seeded those paths sends neither GET at load; two mappings on one page
  share a read still in flight. Without a seed the requests, the 404 fallback and the error text are as before.

## Not in this change

- Which paths an app seeds and producing their bodies server-side: the app's change (dossiq admin-settings-tabs 2.3).
