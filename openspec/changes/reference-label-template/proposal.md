## Why

A filter select over a referenced record and a detail-page header chip both name the record by one field (`labelField`). A person's record has no single name field, so the Employee filter showed ids and the header could not read "Wilco Louwerse" (ConductionNL/nextcloud-vue#4032, found building ConductionNL/humaniq#2291). The `fkResolve` column widget already takes a `labelTemplate`.

## What changes

- A `filterSelects` entry's `source` accepts `labelTemplate` (`{firstName} {lastName}`); each choice is that template filled from the record.
- A `headerFields` entry accepts `labelTemplate`; a referenced object's chip shows it filled from the object.
- Both fall back to `labelField` (then `title`, `name`, the id) when the template gives no text. `labelField` is unchanged.
- The manifest schema and the component docs name the new key.
