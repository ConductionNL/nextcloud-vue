# A facts part can read the first record of a related list

## Why

Board zuiddrecht/DqContracts draws the supplier's Prestaties as "SLA nagekomen 98% · 1 overschrijding in contract C-2025-014": after the count of breached deliveries, the contract the latest breach fell under. dossiq (tenders-run-on-the-tender-case-type 4.2) counts the breaches with a `countFrom` part, but a facts part could only count a related list, not read anything off one of its records.

## What changes

- A part may declare `firstFrom: { register, schema, filter?, sort?: { field, dir } }` with a `path`: the part reads `path` on the first record of that list, newest first by `sort` (`dir` defaults to `desc`), and is drawn like any path part (`label`, `format`, `resolve`, `map`). With `resolve` a reference on that record is named by the referenced record's `labelField`.
- Each list is read once per card (`_limit=1` with `_order[<field>]`), with `@objectId` / `@object.<field>` tokens in its filter.
- While the record is not read, when the list is empty or when it cannot be read, the part is left out; the rest of the line stands.

All opt-in; a card that declares no `firstFrom` reads as before.
