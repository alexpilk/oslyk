# Oslyk

A fast weekly task list. One box takes anything you type or paste, and tasks sit in one list for the week.

- Plain HTML, CSS and JavaScript, with no build step and no dependencies.
- Works offline. Every device keeps its own copy, and changes are sent when there is a connection.
- Data lives in one Google Sheet of yours, reached through the script in `Code.gs.txt`, which runs inside that sheet.
- Optional: the same script shows your Google Calendar meetings in the week, and keeps timed and yearly tasks in a calendar of its own, so that Google Calendar reminds you. It can change no other calendar. The permissions are in `appsscript.json.txt`.
- This repository holds no tasks and no keys. Each device is connected once with a secret code.

`core.js` reads typed text and merges edits, `store.js` keeps and syncs the data, `app.js` draws the screens, `donkey.js` lets the donkey find empty places to stand, `fun.css` holds his moves and the finishing animation, `theme.js` picks light or dark and `sw.js` makes it work offline.

To set up a sheet, open the app and choose "Set up a new sheet".
