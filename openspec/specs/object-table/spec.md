# object-table Specification

## Purpose

Page an object table's rows as the boards draw it.

## Requirements

### Requirement: An object table can page its rows

With `pageSize` above 0, CnWidgetObjectTable and CnDataTable SHALL show one page of the rows they hold and, when there is more than one page, CnPagination's board variant under them: the rows on the page of the total, the page buttons, Previous after the first page and Next before the last. A page past the last after the rows shrink SHALL fall back to the last page. Without `pageSize` the table SHALL render as before.

#### Scenario: Objecttypen

- **GIVEN** an object table with 7 rows and `pageSize: 4`
- **WHEN** it renders
- **THEN** it shows 4 rows and the pager reads "4 of 7", and after Next it shows 3 rows and "3 of 7"

### Requirement: A row can link to the record a field names

With `rowIdField` an object table SHALL open `rowRoute` with the id held at that dot-path of the row, and SHALL not link
a row whose field is empty. Without `rowIdField` it SHALL use the row's own id.

#### Scenario: DqTermijnen payments

- **GIVEN** a payments table with `rowRoute: "CaseDetail"` and `rowIdField: "case"`
- **WHEN** the user clicks a payment row whose `case` is `case-9`
- **THEN** the case page for `case-9` opens

### Requirement: A row can fill a named route param

With `rowRouteParam` an object table SHALL open `rowRoute` with the row's id in the route param of that name. Without
`rowRouteParam` it SHALL fill the param `id`.

#### Scenario: Built app detail route

- **GIVEN** an object table with `rowRoute: "VirtualAppDetail"` and `rowRouteParam: "objectId"`
- **WHEN** the user clicks a row whose id is `app-4`
- **THEN** the router opens `{ name: "VirtualAppDetail", params: { objectId: "app-4" } }`

#### Scenario: No param name

- **GIVEN** an object table with `rowRoute: "CaseDetail"` and no `rowRouteParam`
- **WHEN** the user clicks a row whose id is `case-9`
- **THEN** the router opens `{ name: "CaseDetail", params: { id: "case-9" } }`
