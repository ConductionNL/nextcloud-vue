# child-records-row-choices Specification (delta)

## Purpose

A child-records table whose rows come from another schema's records lets a cell choose among the
values that the picked record holds (a product's variants), instead of a typed code.

## ADDED Requirements

### Requirement: A row offers the choices of its picked record

When `config.addFrom.choices` names a row key, the cell of that key SHALL draw a select of the
entries of the list at `choices.<key>.path` on the row's source record, offering each entry's
`value` key and showing its `label` key (else the value); entries without a value SHALL be left out
and a value offered once. Choosing an entry SHALL write its value into the row key, and an
`addFrom.resolve` whose `when` names the key SHALL ask again. A row whose source record has no such
list SHALL keep the plain cell. The source record SHALL be the one the row was added from, or, for a
row loaded from the server, the record read once by the row's `@id` key.

#### Scenario: A lead line chooses the product's variant
- GIVEN a lead line table with `addFrom.choices.variantSku` reading the product's `variants`
- WHEN the user adds the product "T-shirt" with the variants Small (TS-S) and Large (TS-L)
- THEN the line's variant cell offers Small and Large
- AND choosing Large stores TS-L on the line and asks the price again

#### Scenario: A product without variants
- GIVEN the same table
- WHEN the user adds a product without variants
- THEN the line's variant cell stays a plain cell
