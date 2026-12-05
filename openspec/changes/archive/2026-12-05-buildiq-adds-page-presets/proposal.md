# Proposal: buildiq-adds-page-presets

## Why

A dashboard page can declare ready-made widgets in `config.userWidgets[]`: a
widget the app has already configured (register, schema, filter), offered under
a name a person recognises, such as "Cases you follow". They were offered to
readers through their own arrangement of a page (`userLayout`). Ruben decided on
18 Oct 2026 that a page's layout is the administrator's, changed through buildiq
and the same for every reader, so no app page carries `userLayout` any more and
nothing offers the presets: `CnAddWidgetModal` computes them only behind
`userAddableOnly`, which no caller sets, and its template never draws them.

The coordinator decided on 29 Nov 2026 (dossiq REQ-DASH-030/031, option (a))
that those presets move to the administrator's buildiq palette.

## What changes

- `CnAddWidgetModal` draws the page's ready-made widgets above the type picker in
  pure-create mode whenever its `pageConfig` declares any. Picking one emits
  `submit` with the preset's type, a copy of its content, its title and icon,
  and `preset: <id>`, without the per-type sub-form.
- `CnBuildiqEditButton` passes the active dashboard page's config to the modal,
  so "Add widget" under the buildiq button offers them. Other page types get none.

## Out of scope

Readers adding widgets themselves (retired by the 18 Oct decision).
