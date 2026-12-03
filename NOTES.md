# NOTES

- Current project: `my-project/` — a Leave Tracker for a company. It starts at `my-project/index.html`. The Day 1 landing page is saved and still live at its own link, and is not touched any more.
- Done: demo sign-in (no passwords yet), employees ask for leave and can withdraw it, managers approve, reject or undo, and a dashboard shows every person's days left. Also: search, sorting, CSV download, export/import of the data, and demo reset.
- Rules in the app: only Monday to Friday count, weekends are free. A request that overlaps an old one, or asks for more days than are left, is refused with a clear message.
- Next ideas: real sign-in with a server, leave types (holiday / sick), half days, a calendar view, email alerts.
- Important: the data is saved only inside the browser (localStorage), so each company's data is NOT private from other companies yet. That needs a server and a database later — the rules of this hackathon do not allow one.
- Every change is committed and pushed, so the live page updates.
- Live link: https://aishift-test.github.io/it2-s025/my-project/
