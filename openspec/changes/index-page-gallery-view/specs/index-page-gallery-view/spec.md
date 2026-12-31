## ADDED Requirements

### Requirement: An index page can draw its rows as a gallery of cover images

An index page whose `viewModes` lists `gallery` and that declares `config.gallery` SHALL offer a Gallery view that draws each row as a card with its cover image, its title field and at most four card fields, at the declared card size.

#### Scenario: The gallery draws covers, titles and fields
- **GIVEN** an index page with `viewModes: ["table", "gallery"]` and `gallery: { coverField, titleField, cardFields, cardSize }`
- **WHEN** the reader opens the gallery view
- **THEN** each row is a card with the cover field's image, the title field as its title and the first four card fields, at the named size

#### Scenario: A row without a cover
- **GIVEN** a row whose cover field is empty
- **WHEN** the gallery draws it
- **THEN** the card has no cover image and shows the schema icon instead

#### Scenario: No gallery block, no gallery segment
- **GIVEN** a page that lists `gallery` in `viewModes` but declares no `gallery` block, or does not list it
- **WHEN** it loads
- **THEN** no Gallery segment is offered
