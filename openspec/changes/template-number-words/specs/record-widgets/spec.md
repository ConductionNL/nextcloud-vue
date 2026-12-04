## ADDED Requirements

### Requirement: A template can write a small number as a word

A filled template SHALL write `{path|words:w0:w1:...}` as the word at the value's place in the list, counting from 0. A value that is not a whole number from 0, or lies past the list, SHALL be written as digits. A missing value SHALL empty the template as any token does.

#### Scenario: Two of three evaluators
- **GIVEN** the label "{done|words:Nul:Eén:Twee:Drie} van de {expected|words:nul:één:twee:drie} beoordelaars hebben hun scores ingevuld"
- **WHEN** it is filled with done 2 and expected 3
- **THEN** it SHALL read "Twee van de drie beoordelaars hebben hun scores ingevuld"

#### Scenario: Past the list
- **GIVEN** a list of five words
- **WHEN** the value is 12
- **THEN** the token SHALL read "12"
