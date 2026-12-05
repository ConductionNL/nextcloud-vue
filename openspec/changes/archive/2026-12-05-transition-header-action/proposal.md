---
kind: code
---

# Proposal: transition-header-action

## Summary

A record's lifecycle moves today only through a stage click. A process often wants its few decisive moves as buttons in the page header instead ("ask for a supplement", "refuse", "confirm"), with the decisive one as the primary button, and wants each record type to pick its own.

This change adds that generically:

- A header action of type `transition` moves the page's record through OpenRegister's `/transition` endpoint, the stage-click path, so the same guards apply. It names its move by target state (`to`) or action key (`transition`), reads `/available-actions` once per record, is hidden while the move is not offered and disabled with the guard's sentence while it is blocked. An optional `reason` and the move's own inputs are asked in one dialog first.
- `CnDetailPage` prop `transitionActionsFrom` (manifest `config.transitionActionsFrom`) reads a list of such actions from the record's context (for example its case type), so data can declare transition buttons. `quickActionsFrom` and `primaryActionFrom` can name them. Record data can only ever create actions of type `transition`.

## Scope

- `src/composables/useLifecycleTransitions.js`: `pickTransitionMove`, `transitionActionInputs`.
- `src/components/CnActionButtons/CnActionButtons.vue`: type `transition`.
- `src/components/CnDetailPage/CnDetailPage.vue`: prop `transitionActionsFrom`.
- `src/schemas/app-manifest-v2.schema.json`: action type `transition`, keys `transition`, `to`, `reason`; detail key `transitionActionsFrom`.
- Docs: `docs/components/cn-action-buttons.md`, `docs/components/cn-detail-page.md`.
- Out of scope: the server side. Guards, grants and the closing result stay where they are (OpenRegister and the app's action provider).
