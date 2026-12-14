# A cell can show the row's next action

## Why

A team lead's start page lists the cases whose deadline is at risk
("Termijnen in gevaar"), and each row ends in the action it asks for:
"Signaal aan het OM" for one far past its deadline, "Voorrang geven" for one
due today, "Rappel sturen" for one paused on the applicant, "Volgen"
otherwise. The table can show buttons (`actions`) only when the page resolves
them in code, and a `link` cell needs the label stored on the row.

## What changes

- A built-in cell widget `nextAction`: `widgetProps.rules`, a list of
  `{ when?, label, route?, params?, href? }` tried in order. The first whose
  `when` (the local `visibleWhen` grammar, `@today` included) holds names the
  action; its label goes through the host's translate and takes `{field}`
  tokens. Without a match the cell's own value is the label. The button goes
  to a manifest page (`route` + `params`) or an `href` with `{field}` tokens,
  checked by `safeHref`; the rule's target wins over `widgetProps`' own. A
  click does not reach the row. Nowhere to go draws the label as text.

Generic: any list of records with a next step (cases, tickets, invoices).
The rules are configuration.
