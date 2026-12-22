# Tasks: board-version-title-size

- [x] 1. look-board.css reads the variable, 17px default
- [x] 2. CnAdminSettingsShell versionTitleSize
- [x] 3. Tests; board-settings-card-controls spec corrected
- [x] 4. Apps whose board draws another size pass it (pipelinq 19, opencatalogi 18, buildiq 16): their lanes — re-measured on design-system main 5b0aafe (5 Dec 2026): PqAdmin and BqAdminSettings (NcAdminSettings) now draw the version title at 17px, the default, so pipelinq and buildiq pass nothing; OcSettings and OcCatalogueSettings draw 18px, so opencatalogi passes `versionTitleSize: 18` (ConductionNL/opencatalogi#3569, merged).
