# Hex wave background

## Why
Ruben approved the animated sign-in design on 16 Dec 2026 (design-system#1553: boards `conduction/SignInAnimated` and `conduction/LpTodayAnimated`). The pulsing hex grid is one reusable element: it returns behind thematiq's login and behind launchpad's welcome banner, and other apps can opt in. Shared components grow in this library.

## What changes
- `CnHexWaveBackground`: a Vue component that draws the grid behind its positioned parent.
- `mountHexWave` and `hexWaveGrid` in `src/utils/hexWave.js`, with `src/css/hex-wave.css`: the same element for a page without Vue, such as a PHP login template. One source, two delivery forms.
- Colours and rhythm are `--cn-hex-wave-*` custom properties; the fallbacks are the approved design.

## Impact
New exports only. No existing prop, event or slot changes.
