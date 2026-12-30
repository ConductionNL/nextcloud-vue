# stat-widget Delta

## ADDED Requirements

### Requirement: A stat tile can show what is left of its limit

A stat tile MAY declare `limitStyle: "remaining"`. The figure after "/" SHALL then be the limit minus the tile's value,
never below 0, and reaching the limit SHALL NOT tint the tile. While the value is unread the figure SHALL be left out.
A tile that declares both `limitSource` and a static `limit` SHALL use the static `limit` when the count, once read,
is null or 0.

#### Scenario: Hours still to book this week

- **WHEN** the tile sums the viewer's hours booked this week (32), with `limitSource` summing the viewer's contract
  hours per week (40) and `limitStyle: "remaining"`
- **THEN** the tile reads "32 / 8"
- **AND** no amber tint

#### Scenario: More booked than the contract

- **WHEN** the viewer booked 44 hours against 40 contract hours
- **THEN** the tile reads "44 / 0"

#### Scenario: No contract on record

- **WHEN** the `limitSource` sum answers 0 (no contract) and the tile declares `limit: 40`
- **THEN** the tile reads "32 / 8"
