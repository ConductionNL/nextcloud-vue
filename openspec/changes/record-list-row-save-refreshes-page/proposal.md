# A record-list row save refreshes the page when its rows come from the page's record

## Why

A record list can take its rows from the page's own record (`objectRows`), as learniq's AI processing disclosure does with its AI features. After a row action or an `open-form` row form saves, the list only re-maps the rows it already has, so the row keeps its old value until the reader reloads the page.

## What changes

- After a successful row save, a list whose rows come from the page's record announces `cn:page:refresh`. The detail page reads its record again, and the rows follow it.
- A list with its own endpoint source, or its own register and schema, reloads its own rows as before and announces nothing.

Tracking: ConductionNL/nextcloud-vue#3948.
