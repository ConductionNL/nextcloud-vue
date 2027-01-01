# Spec: The next-step source reads again on a page refresh

## MODIFIED Requirements

### Requirement: A what-now stage can read its counts from an endpoint

A `nextStep` stage, or the `nextStep` itself for every stage that names none, MAY declare `source` in the
`endpointSource` shape. The detail page and the `next-step` widget SHALL read it for the record's stage, with
`@objectId` and `@object.<field>` resolved, and SHALL expose its answer under `@source` to the item tokens and to
`doneWhen`. It SHALL be read again for another record, another stage, after the record is saved, and when a page
refresh (`cn:page:refresh`) reaches the page, also when the record itself did not change.

#### Scenario: An item ticks on a count

- **GIVEN** the item `{ "doneWhen": { "field": "@source.submissions", "op": "gt", "value": 0 } }`
- **WHEN** the source answers 5 submissions
- **THEN** the item is done

#### Scenario: An item ticks after a page refresh

@e2e exclude a bus contract; tests/components/CnNextStepChecklistTokens.spec.js mounts the detail page and the widget and emits the refresh
- **GIVEN** the same item while the source answers 0 submissions
- **WHEN** a widget on the page saves something the source counts, leaves the record unchanged, and emits `cn:page:refresh`
- **THEN** the source is read again and the item is done
