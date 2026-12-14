# extends-form-section Specification

## Purpose

Show where a chosen record's own questions begin on a form.

## Requirements

### Requirement: A chosen record's fields can open a section named after it

An `x-openregister-extends-form` declaration MAY carry `section: { heading, note, fallback }`. The fields it adds SHALL then open a section of their own: a heading across the form, where `{label}` in `heading` is replaced by the chosen record's title (the picker's option label when it holds the option, else the record's `title` or `name`), and `note`, when given, as a line under the heading. While no title can be read, the heading SHALL be `fallback`, or `heading` without the placeholder. Choosing another record SHALL rename the heading and replace the fields under it; with no record chosen there SHALL be no section. The heading and the note SHALL go through the app's translate function. A declaration without `section` SHALL add its fields as before.

#### Scenario: The Woo request's questions under their own heading

- **GIVEN** a New case form whose case type picker declares `section: { heading: 'Details of the {label}', note: 'These fields come from the case type. Another case type asks other fields.' }`
- **WHEN** a handler chooses the case type Woo-verzoek
- **THEN** the case type's questions SHALL follow a heading "Details of the Woo-verzoek" with that note under it

#### Scenario: Another case type renames the section

- **GIVEN** the form above with Woo-verzoek chosen
- **WHEN** the handler chooses Wmo-melding instead
- **THEN** the heading SHALL read "Details of the Wmo-melding" and only Wmo-melding's questions SHALL follow it
