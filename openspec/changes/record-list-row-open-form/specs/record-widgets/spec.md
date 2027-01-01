# record-widgets (delta)

## ADDED Requirements

### Requirement: A record-list row action can open a form for its row

A record list row action of `type: "open-form"` with an `endpoint` and `formProperties` SHALL open a form dialog for the row it was picked on, with `@row.<field>` tokens in the endpoint URL and in the form's `props` filled from that row. Saving SHALL send the form's fields to the endpoint; on success the list SHALL read again and the dialog SHALL close, and on an error the dialog SHALL stay open and show the server's message.

#### Scenario: The action opens a form with the declared fields

- GIVEN a record list with a row action of `type: "open-form"` that names an `endpoint` and `formProperties`
- WHEN the reader picks that action on a row
- THEN a form dialog opens with those fields

#### Scenario: Row tokens are filled

- GIVEN the endpoint URL or a form default names `@row.<field>`
- WHEN the form opens and is saved
- THEN the token is filled from that row

#### Scenario: Saving reloads the list, an error keeps the dialog open

- GIVEN the reader saves the form
- WHEN the endpoint answers success
- THEN the list reloads and the dialog closes
- AND when the endpoint answers an error, the dialog stays open and shows the server's message
