# Proposal: version-card-default-title-translated

## Why

buildiq's live pass of BqBeheerInstellingen (b-buildiq, 30 Nov 2026) showed the admin version card titled
"Version information" on a Dutch page, while "Configured version" in the same card read Dutch. The default titles
of CnVersionInfoCard (`title`, `description`, `cardTitle`) and CnAdminSettingsShell (`versionTitle`) were prop default
factories. Vue resolves those before `setup()` runs `ensureTranslations()`, so on a page where the shell is the first
library surface the catalogue is not registered yet and the default comes out English. Every app on the shell without
its own title shows it (integriq, opencatalogi and the rest of the admin-settings-tabs adopters).

## What changes

- The four props default to `''`; the card resolves the translated default at render time, after the catalogue is
  registered. A title an app passes stays exactly as given.

## Not in this change

- No new props, no CSS, no catalogue keys (the keys exist in every locale already).
