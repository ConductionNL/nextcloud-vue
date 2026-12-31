## ADDED Requirements

### Requirement: The description shares its read with the page's widgets

A dashboard's `descriptionSource` read MUST go through the shared endpoint cache that widgets' `endpointSource` reads use, keyed on the url without `/index.php` and without params. A widget GET of that url MUST be served from the description's read, and the description MUST join a widget read of that url that is still running. A description refresh MUST read past the cache and replace the cached answer.

#### Scenario: The header sentence and the widgets read one request
- GIVEN a dashboard whose `descriptionSource` url is also a widget's `endpointSource` url (a GET without params)
- WHEN the page opens
- THEN the url is requested once, the description shows its text and the widget reads its part of the same answer

#### Scenario: The description joins a widget read that started first
- GIVEN a widget whose read of the url started before the description's
- WHEN the description reads the url, written with `/index.php`
- THEN it joins the widget's request instead of sending its own

#### Scenario: A refresh reads past the cache
- GIVEN a page showing a description read from the cache
- WHEN `cn:dashboard:description-refresh` is emitted
- THEN the endpoint is read again and the page shows the new answer
