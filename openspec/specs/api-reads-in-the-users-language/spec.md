# api-reads-in-the-users-language

**Status**: implemented
**Scope**: nextcloud-vue

## Purpose

OpenRegister answers a translatable value (a status name, a case type title)
in the language the request asks for: `?_lang`, then `Accept-Language`, then
the register default. A browser sends its own languages, so a reader whose
Nextcloud language is Dutch and whose browser is English read English status
names under Dutch labels. The library's requests ask for the user's Nextcloud
language instead.

## Requirements

### Requirement: The app's requests ask for the user's Nextcloud language

On a signed-in page the library SHALL send the user's Nextcloud language, as a
BCP 47 tag (`nl`, `en-GB`), as `Accept-Language` on the app's
`@nextcloud/axios` client (set as a client default by `registerTranslations()`)
and on the headers `buildHeaders()` gives the object store's fetches. A header
the app already set on the client SHALL be left alone. A public page (bearer
transport) SHALL send no such header, and a page that names no language SHALL
send none.

#### Scenario: A Dutch user with an English browser reads Dutch status names
- GIVEN a user whose Nextcloud language is `nl` and whose browser sends `Accept-Language: en-US`
- WHEN a case page reads the case type's status types from OpenRegister
- THEN the request carries `Accept-Language: nl`
- AND the stage bar reads `Ontvangen`, not `Received`

#### Scenario: A regional language is sent as a BCP 47 tag
- GIVEN a user whose Nextcloud language is `en_GB`
- WHEN the store builds its request headers
- THEN `Accept-Language` is `en-GB`
