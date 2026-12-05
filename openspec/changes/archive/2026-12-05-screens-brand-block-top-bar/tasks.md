# Tasks: screens-brand-block-top-bar

> ADR-032 `kind: code`. Each task: jest green, JSDoc on new props, the
> component reference doc generated.

## Implementation tasks

### Task 1: The brand resolver and the placement key
- **spec_ref**: `openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-an-app-can-keep-the-brand-block-in-the-navigation`
- **files**: `src/utils/resolveBrand.js`, `src/schemas/app-manifest-v2.schema.json`, `tests/utils/resolveBrand.spec.js`
- **acceptance_criteria**:
  - `nav.brand.placement` validates as `header` or `nav`; another value fails
  - The resolver returns the same shape `CnAppNav` read before
- [x] Implement
- [x] Test

### Task 2: CnBrandBar in the Nextcloud header
- **spec_ref**: `openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-the-board-look-draws-the-brand-block-in-the-nextcloud-header`
- **files**: `src/components/CnBrandBar/CnBrandBar.vue`, `src/components/CnAppRoot/CnAppRoot.vue`, `tests/components/CnBrandBar.spec.js`
- **acceptance_criteria**:
  - The block mounts in `#header` under the board look with a brand, not otherwise
  - An app that replaces the navigation through `menu` still gets the block
  - `placement: "nav"` mounts nothing; no `#header` falls back to the navigation
  - Nextcloud's own nodes are never touched; a re-render yields one block, not two
- [x] Implement
- [x] Test

### Task 3: The navigation steps aside
- **spec_ref**: `openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-the-navigation-does-not-draw-a-brand-block-the-header-already-draws`
- **files**: `src/components/CnAppNav/CnAppNav.vue`, `tests/components/CnBrandBar.spec.js`
- **acceptance_criteria**:
  - One brand block exists under the default placement
  - The `brand` slot of `CnAppNav` still renders when filled
- [x] Implement
- [x] Test

### Task 4: Sizes in a browser
- **spec_ref**: `openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-the-board-look-draws-the-brand-block-in-the-nextcloud-header`
- **files**: `e2e/screens-brand-block-top-bar.e2e.js`
- **acceptance_criteria**:
  - 237px block and 34px emblem measured in a header
- [x] Implement
  - `e2e/screens-brand-block-top-bar.e2e.js` on `e2e/harness/BrandBarHarness.vue` (`?brandbar=1`): a 50px flex `#header` with Nextcloud's app menu and user menu nodes.
- [x] Test
  - 3 passed in Chromium (5 Dec 2026): brand link 237px and emblem 34px (URL and theme emblem), the block first in `#header` with Nextcloud's nodes after it in order, divider 12px on, and a re-rendered header gets one block back. Mutation (220px width, no re-insert): 3 red. A harness header, not a live Nextcloud `#header`; the layout rules the block depends on (a flex header, height 50px) are the same.

### Task 5: Leave the top bar brand to thematiq's light layout
- **spec_ref**: `openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-under-thematiqs-light-layout-the-top-bar-brand-is-thematiqs`
- **files**: `src/utils/thematiqLightLayout.js`, `src/components/CnAppRoot/CnAppRoot.vue`, `tests/components/CnBrandBar.spec.js`
- **acceptance_criteria**:
  - Under `--thematiq-light-layout: 1` no CnBrandBar renders and `cnBrandInHeader` is true for a non-`nav` placement
  - Without it the block renders in the header as before
- [x] Implement
- [x] Test
