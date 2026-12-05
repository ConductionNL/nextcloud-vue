## ADDED Requirements

### Requirement: links can draw as cards with the address

With `content.linkLayout: "card-row"` each link MUST draw as a card with the icon in a 32px tinted square beside a bold label, and one muted line under the label: the link's `description`, else its address without scheme, `www.` and trailing slash. The form MUST offer the layout as "Card with address".

#### Scenario: Kennisbank
- GIVEN a link "Paspoort" to https://www.zuiddrecht.nl/paspoort/ without a description
- THEN its card reads "Paspoort" over "zuiddrecht.nl/paspoort"
