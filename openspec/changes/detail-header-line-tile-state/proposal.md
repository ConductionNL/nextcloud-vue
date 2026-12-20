# A detail header can draw a line under the name, a tile beside it, and the record's state

## Why

done-thematiq measured the KVK detail boards on 4 Dec 2026 (thematiq change kvk-detail-header-card). After the breadcrumb and the buttons (detail-breadcrumb-above-header) three header gaps were left that a theme cannot close, because the library draws nothing a stylesheet could reach:

- kvk/DqCaseSoleProprietorship and kvk/DqCaseAnnualAccounts draw a line under the name saying who filed the case and when, or how late it is.
- kvk/DqCompany draws a 64px tile with the company's building left of the name (titleX 403 on the board, 318 live).
- kvk/DqCaseAnnualAccounts draws the header's top line red (#bc3f38) while the case is late; the theme has no hook on the header for "late".

## What changes

- CnDetailPage `headerLine` (manifest `config.headerLine`): a template like `headerMeta`'s, or `[{ when?, text }]` with the first holding entry taken, drawn as a line under the name in both looks.
- CnDetailPage `headerTile` (manifest `config.headerTile`): `{ icon, when? }`, a 64px tile beside the name; colours through two CSS variables.
- CnDetailPage `headerStateWhen` (manifest `config.headerStateWhen`): `[{ when, state }]`; each holding entry adds `cn-detail-page__header--state-<state>` and the name to `data-header-state` on the header. The library draws nothing for a state; a theme does.

All three are opt-in; a page that declares none renders as before.
