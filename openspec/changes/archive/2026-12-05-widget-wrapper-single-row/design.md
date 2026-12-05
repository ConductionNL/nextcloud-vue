# Design
A modifier class `cn-widget-wrapper--single-row`. The card becomes `flex-direction: row; flex-wrap: wrap;
align-items: center`; the header is `display: contents`, so its left group and actions become row items; the content
takes `order: 1`, the actions `order: 2` with `margin-inline-start: auto`. Theme hooks: `--cn-widget-single-row-padding`
(18px 22px), `--cn-widget-single-row-gap` (16px), `--cn-widget-single-row-body-offset` (0, extra space before the body).
The content area loses its padding and scroll (a row has nothing to scroll). The DOM order stays header then body.
