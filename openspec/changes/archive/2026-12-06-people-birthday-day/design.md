# Design
- `showBirthdayDay` computed, `birthdayDayOf(user, now)` method (local calendar days; 29 Feb falls on 28 Feb in other
  years). Words from `Intl.RelativeTimeFormat` (`numeric: 'auto'`) and `toLocaleDateString` in `getLanguage()`, first
  letter capitalised: no new catalogue strings, every locale covered.
- The chip takes the status slot's place at the row end (`margin-inline-start: auto`).
