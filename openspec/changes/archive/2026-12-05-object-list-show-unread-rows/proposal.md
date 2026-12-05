# Object list widget: a placement can turn off the unread marking

## Why
compdiff kvk/LpTeamLead (local measure 20261203-0813), card "Termijnen in gevaar": the board draws each case title in
regular rows without a dot; live every row has a dot before the title and the Onderneming, KVK-nummer and Behandelaar
cells in bold. The rows are `@self.unread` for the team lead, so CnDataTable draws its unread marking (dot and bold
row). CnIndexPage can turn it off (`showUnreadRows`); CnObjectListWidget cannot.

## What changes
- CnObjectListWidget reads `content.showUnreadRows`; `false` passes `showUnread: false` to its tables (grouped and
  flat). Unset or true keeps today's marking, so no existing placement changes.
- Launchpad sets it on the kvk team lead's "Termijnen in gevaar" placement; nothing is named after a demo.
