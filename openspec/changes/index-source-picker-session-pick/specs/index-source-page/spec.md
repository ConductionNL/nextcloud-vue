## ADDED Requirements

### Requirement: A picker page starts from the pick made earlier in the session

`CnIndexSourcePage` MUST remember the register and schema of every pick in the browser session and start from that pick when neither the address nor the `register` and `schema` props name one. An address that names a pick wins and becomes the remembered pick. The remembered pick MUST be readable and writable from an app page through an exported helper. Unavailable session storage MUST NOT cause an error.

#### Scenario: A picker page starts from the session's pick
- **GIVEN** the reader picked register `r1` and schema `s1` on one `CnIndexSourcePage` in this browser session
- **WHEN** they open another `CnIndexSourcePage` whose address has no `register` or `schema` query parameter
- **THEN** the page starts with `r1` and `s1` picked and writes them into its address

#### Scenario: The address wins over the remembered pick
- **GIVEN** a remembered pick `r1` / `s1`
- **WHEN** a page opens with `?register=r2&schema=s2`
- **THEN** it shows `r2` / `s2`, and `r2` / `s2` becomes the remembered pick

#### Scenario: An app page shares the same pick
- **GIVEN** an app page that is not a `CnIndexSourcePage`
- **WHEN** it calls the exported helper to write or read the session pick
- **THEN** a `CnIndexSourcePage` opened afterwards starts from that pick, and the app page can read a pick made on a `CnIndexSourcePage`

#### Scenario: No storage, no failure
- **GIVEN** session storage is unavailable or throws
- **WHEN** a picker page opens
- **THEN** it behaves as before (empty pick, the "Pick a register and a schema" empty state) without an error
