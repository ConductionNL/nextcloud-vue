# Reports page cards read from a list of objects

## Why

`CnReportsPage` draws only the cards a manifest lists in `config.cards`. OpenRegister's Reports page lists the report dashboards stored in its `reports` register, so it cannot use the shared page and keeps a custom `ReportsIndex` view (ConductionNL/openregister#21762).

## What changes

- `config.cardSource` (`{ url, responsePath?, fields?, route, param?, countLabel? }`) reads a list of objects and makes one card per object: title, description, category and a count read at the paths `fields` names, opening `route` with the object's id.
- Sourced cards sit next to any declared `cards`; a category a sourced card carries is offered in the filter even when `config.categories` does not name it.
- A card's router location carries `params` when the card has them.

## Impact

`CnReportsPage` only; a page without `cardSource` renders as before.
