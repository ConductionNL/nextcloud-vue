# shipped-configuration-section Specification

## Purpose

TBD - created by archiving change shipped-configuration-remove-set. Update Purpose after archive.

## Requirements

### Requirement: An admin removes a loaded set after a confirm

With `setsUrl` the section SHALL list the loaded sets from `{ sets: [{ id, label }] }`,
labels through the host's translate. With `removeSetUrl` each set SHALL have a
Remove button named after the set, which SHALL ask first and post only after a
yes. The answer's `message` SHALL be shown, as an error unless `success` is
`true`; a refusal SHALL show the server's `message` or `reason`. The list SHALL
be read again after a removal.

#### Scenario: Removing the company example set

- **GIVEN** the loaded sets "Company" and the Remove button of "Company"
- **WHEN** the admin confirms
- **THEN** the section posts the set's remove path, shows the server's message and reads the sets again

### Requirement: The shipped configuration section says each seeded object's state and offers its newer version

`CnShippedConfigurationSection` SHALL list `GET {endpoint}/{schema}` with each object's state in words, its set and version, and a button to take a newer version only where `updateAvailable` holds and the object is not removed. Taking it over a local change SHALL say so on the button and post `acceptLocalChangeLoss: true`. A refusal's `reason` SHALL be shown. An empty ledger beside a register that holds objects SHALL say how many it holds.

#### Scenario: A changed case type has a newer version

- **WHEN** a row is `{ state: "changed", updateAvailable: true, latestVersion: "1.1" }`
- **THEN** it reads "Shipped, changed here" and offers "Take 1.1 and lose your change"
