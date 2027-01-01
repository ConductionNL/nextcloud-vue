# Tasks: The next-step source reads again on a page refresh

- [x] 1. `CnDetailPage.onPageRefreshBus` reads the next-step source again and hands it to `waitUntil`.
- [x] 2. `CnNextStepWidget` subscribes to `cn:page:refresh` and reads its source again.
- [x] 3. Tests in `tests/components/CnNextStepChecklistTokens.spec.js` (the widget and the detail page, record unchanged).
- [ ] 4. Release on development, then decidiq bumps the library for decidiq#3706.
