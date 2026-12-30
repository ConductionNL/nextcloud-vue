# The compact files list can leave its folder line out

## Why

Board LpDepartment draws "Team files" with the folder named in the card's header
note ("Files · folder Permits") and the first file right under the header
separator. CnFilesWidget's compact layout always draws its own "Folder Permits"
line, so the folder is named twice and the list starts 21px too low. The rows on
the board are also taller (46px) than the compact list's 7px padding gives.

## What changes

- `content.folderLine` (default `true`): `false` leaves the compact layout's
  folder line out. The toolbar stays out as before.
- `--cn-files-row-padding-block` (default `7px`): the block padding of a compact
  row, so a host style can set the row height.

Defaults keep today's drawing for every app and style.
