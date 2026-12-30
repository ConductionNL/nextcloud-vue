# The reason on a system marker reads in the reader's language

## Why
CnAttentionFlagWidget shows the markers the system raised on a record with the panel they point at and a reason. The panel label goes through the host translate; the reason does not. An app stores the reason when the record is saved, so a reason written in English (a seed, a background job, a save in another language) stays English for every reader, although the app's catalogue translates it. Seen on Dossiq's case page: "The date this case had to be decided by has passed." under a Dutch "Overzicht".

## What changes
- The widget passes a system marker's reason through the injected `cnTranslate`, as it already does the panel label. A reason the catalogue does not know is shown as stored, so nothing changes for an app without that entry.
- A person's flag reason and the history rows stay as written: those are someone's own words.

## Impact
CnAttentionFlagWidget only. No prop or config change.
