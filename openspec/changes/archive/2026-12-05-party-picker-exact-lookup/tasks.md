# Tasks: party-picker-exact-lookup

- [x] 1.1 Test (red first): CnPartyPicker exact lookup cases.
- [x] 1.2 `isExactLookup` + POST.
- [x] 1.3 dossiq: the Resident source's lookup on the guarded lookup endpoint.
  - found shipped (or-12, 5 Dec): dossiq development `src/menu-layout.simple.json` Resident source `lookup: { url: /apps/dossiq/api/people/lookup, when: ^[0-9]{9}$ }` (and CoC `/api/companies/lookup`, `^[0-9]{8}$`); `appinfo/routes.php` serves both as POST (`personLookup#lookup`, `companyLookup#lookup`)
