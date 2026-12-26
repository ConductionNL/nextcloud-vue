# Proposal: eyebrow-source-tasks-today

## Why

The conduction-Shell board draws Dossiq's Mijn zaken with the eyebrow "Dossiq · Dienstverlening" and a side card that
lists today's tasks, or says "Geen taken voor vandaag" when there are none. Today the eyebrow is a plain string, so the
page can only say "Dossiq", and the tasks card lists every open task ("23 open tasks") without a title on its empty
state (ConductionNL/nextcloud-vue#3667, found while building ConductionNL/dossiq#10350).

## What changes

- CnIndexPage fills `{source}` in `config.eyebrow` from the value `config.headerMetaSource` already answers for the
  header note. A part in `[...]` holding the token is left out while the value is unknown; a bare token without a value
  is dropped with the separator before it. An eyebrow without the token behaves as before.
- CnTasksWidget takes `content.dueWithin: "today"`: only the tasks due by the end of today stay, overdue ones included,
  a task without a deadline leaves, and the count says how many stayed.
- CnTasksWidget takes `content.emptyTitle`: a title drawn above the empty line, through the host translate function.
- Schema 2.258.0: the `config.eyebrow` description names the token. The tasks card's `content` stays free-form.

## Impact

Configuration only for consumers. Every page and card that does not set the new token or keys renders unchanged.
