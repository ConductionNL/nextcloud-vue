# prefill-duration-as-date Specification

## Purpose

Let a chosen record's duration fill a date field of the form, so a case type's processing term fills a planned end date.

## Requirements

### Requirement: A prefill source can turn a duration into a date

An `x-openregister-prefill` `fields` entry SHALL accept, besides a source property name, a source `{ from, as: 'dateAfter' }`. For such a source the chosen record's value SHALL be read as an ISO 8601 duration of years, months, weeks and days, and the target SHALL be offered the date that long after today as `YYYY-MM-DD` in local time. A month counted from a day the target month lacks SHALL land on that month's last day. A value that is no date duration SHALL offer nothing, so the target keeps what it has. The empty-target and create-only rules of the prefill SHALL apply unchanged.

#### Scenario: A 28-day term fills the planned end date

- **GIVEN** a case type with `processingDeadline: P28D` and a form whose case type picker declares `plannedEndDate: { from: 'processingDeadline', as: 'dateAfter' }`
- **WHEN** a handler chooses that case type on 8 December 2026 with Planned end date empty
- **THEN** Planned end date SHALL read 2027-01-05

#### Scenario: A value that is no duration offers nothing

- **GIVEN** a case type whose `processingDeadline` is empty
- **WHEN** a handler chooses it
- **THEN** Planned end date SHALL stay as it was
