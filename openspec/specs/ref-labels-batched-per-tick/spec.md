# ref-labels-batched-per-tick Specification

## Purpose

TBD - created by archiving change ref-labels-batched-per-tick. Update Purpose after archive.

## Requirements

### Requirement: Reference reads made together share one request

The resolver from `createRefLabelResolver` SHALL send one request per object type for all `resolve` calls made in the same tick, asking for the union of their uncached ids and of the fields they need. Each call SHALL get the same value it would get from a request of its own: its label with the title and name fallback, or in strict mode exactly its field. A read that fails SHALL resolve every id of that read to null without throwing.

#### Scenario: A pill reads its label and its colour
- **GIVEN** a resolver and a status object `s1` that is not cached
- **WHEN** `resolve(r, 'status', ['s1'], 'title')` and `resolve(r, 'status', ['s1'], 'colour', { strict: true })` are called in the same tick
- **THEN** one request is sent with `_ids=s1` and `_fields` holding `title`, `name` and `colour`, and the calls return the title and the colour

#### Scenario: Calls in later ticks
- **GIVEN** a resolver whose first read has been sent
- **WHEN** a call for an id that is not cached is made after it
- **THEN** that call sends its own request

#### Scenario: The shared read fails
- **GIVEN** two calls in the same tick
- **WHEN** their shared request fails
- **THEN** both resolve their ids to null
