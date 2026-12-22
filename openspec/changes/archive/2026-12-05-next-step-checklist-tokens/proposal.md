# Proposal: next-step-checklist-tokens

## Why

Board DqTender's "Wat nu? Stap 5: beoordeling" reads "5 inschrijvingen ontvangen voor de sluiting op 13 okt" and "Twee
van de drie beoordelaars hebben hun scores ingevuld". The case page drew fixed texts ("De inschrijvingen zijn ontvangen
voor de sluiting"), because a checklist item's label was a constant and the counts are not fields of the tender case:
they are the bids and evaluations that point at it (dossiq tenders-run-on-the-tender-case-type 4.2). Storing them on the
case would need a recount on every bid and every score.

## What changes

- A checklist item's `label` and `hint` take `{path}` tokens and a list of candidates, as the title and `after` already
  do (next-step-title-tokens). An item none of whose candidates fills is left out.
- A stage, or the whole `nextStep`, may name a `source` in the `endpointSource` shape. CnDetailPage and the `next-step`
  widget read it for the record's stage and put the answer under `@source`, so tokens and `doneWhen` can read it. It is
  read again for another record, another stage and after each save (`@self.updated`); while it reads, or after a failed
  read, tokens over `@source` stay empty and the next candidate shows.
- `{path|plural:one:other}` writes a number with the noun that agrees with it ("1 inschrijving", "5 inschrijvingen").
- Manifest schema 2.220.0.
