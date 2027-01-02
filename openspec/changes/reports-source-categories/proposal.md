# A category only sourced cards name

## Why
A reports page can read its cards from objects (`config.cardSource`, change
`reports-card-source`). Those objects carry their own category. When the page
declares no label for it in `config.categories`, the category filter does not
offer it and the board look drops the card into the loose section without a
heading, so the reader cannot narrow to it. OpenRegister's reports register is
the first page that needs this (ConductionNL/openregister#21762).

## What changes
- A category that only a sourced card names becomes a category of the page,
  labelled with its own key and listed after the declared ones.
- The filter offers it and the board look gives it a section of its own.
- A declared card with an undeclared category keeps today's behaviour.

This carries the one behaviour of ConductionNL/nextcloud-vue#3842 that
development did not have after #3790 shipped `cardSource`.
