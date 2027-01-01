## 1. Read through the cache
- [x] 1.1 `CnDashboardPage.readDescriptionSource()` reads through `fetchSharedResponse` (delivered by #3719, kept here)
- [x] 1.2 Re-read when the resolved url changes; a refresh forces a fresh read
- [x] 1.3 `sharedDescriptionRead(url)` keeps working for header components

## 2. Tests and docs
- [x] 2.1 `tests/components/CnDashboardPageDescriptionSharedRead.spec.js` covers the three scenarios; the older description specs clear the shared cache
- [x] 2.2 No prop, event or slot changed; `npm run check:docs` passes
