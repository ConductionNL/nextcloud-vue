# A people list can draw its initials as a picture

## Why
Boards draw a new colleague's row with a picture placeholder: the person's initials in a framed tile, announced as
"Picture of <name>". The people list's initials badge is hidden decoration with no frame, so a demo cannot match those
boards, and the compdiff measurement reads the badge as a pill instead of a picture.

## What changes
- `content.listAvatar: 'picture'` (list layout): the same initials badge, but an image (role img) named
  "Picture of <name>", with the modifier class `cn-people-widget__list-initials--picture`.
- The picture reads its frame from `--cn-people-list-picture-border` (none), `--cn-people-list-picture-ring`
  (a box shadow, none) and `--cn-people-list-picture-radius` (50%); the frame sits outside the badge size.
- `'initials'` and the default `'image'` are unchanged.

## Impact
Opt-in. No placement changes until its configuration sets `listAvatar: 'picture'`; without the frame variables it
looks exactly like `'initials'`.
