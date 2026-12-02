# A host can set the next-action button's text colour

## Why
Board kvk/LpTeamLead draws the Actie buttons of "Termijnen in gevaar" ("Herverdelen", "Voorrang geven", "Volgen") with dark text (#343434) and a light grey border. Live the bordered `nextAction` button reads `var(--color-main-text)`, which a theme may redefine on tertiary buttons themselves (thematiq does: the KvK set makes it its button colour, cobalt). A dashboard cannot pick the text colour of this one button without changing every tertiary button.

## What changes
- The bordered `nextAction` button reads its text colour from `--cn-next-action-color`, falling back to `var(--color-main-text)` as today.
- Its border already reads `--cn-next-action-border-color`; unchanged.
- Unset, nothing changes: Zuiddrecht, La Frankendesk and every other table draw as before.
