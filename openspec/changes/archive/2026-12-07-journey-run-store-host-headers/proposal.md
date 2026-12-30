# Proposal: journey-run-store-host-headers

## Why

A portal resident (portaliq) is not a Nextcloud user: they hold the portal's own bearer session, and the portal mounts `CnJourney` against its own run endpoint, which proxies OpenRegister's journey-run API with the resident asserted as the run's owner (OpenRegister's `DraftOwner::portalSubject`, as portaliq's intake drafts already do). The run store sends only `Content-Type` and the run's resume token, and `cnFetch` adds Nextcloud's request token, so the portal's credential never reaches its proxy. Switching `cnFetch` to its `public` transport is page-wide and would move every other library call on the page with it. This is what keeps task 4 of portaliq's `leges-step-in-the-portal-journey` (shillinq `leges-at-intake` 2.2) from mounting the journey.

## What changes

- `createJourneyRunStore({ headers })`: an object, or a function answering one per request, merged into every run request (`answer`, `save`, `resume`). Read per request, so a rotated bearer is used. The store's own `Content-Type` and the run's `X-Journey-Run-Token` win over a host header of the same name; anything but a plain object is ignored.
- `CnJourney` and `CnJourneyDialog` take a `runHeaders` prop handed to the store they create.
- Docs: `cn-journey.md`, `cn-journey-dialog.md` and their generated partials.

## Out of scope

- portaliq's run proxy and page (portaliq `leges-step-in-the-portal-journey` task 4).
- Any change to OpenRegister's own run route, which needs no extra header.
