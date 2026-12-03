# NOTES

- Current project: `my-project/` — a Leave Tracker for the company CF. It starts at `my-project/index.html`. The Day 1 landing page is saved and still live at its own link, and is not touched any more.
- The team: Apurv, Sonia and Bhaskar are managers. Sonia reports to Apurv. Maglina, Alex and Anupam report to Sonia. Bill and Dikshant report to Bhaskar. Everyone starts at 18 to 24 days a year.
- Done: demo sign-in (no passwords yet), employees ask for leave and can withdraw it, managers approve, reject or undo, and a dashboard shows every person's days left with a Team filter, search, sorting, CSV download, export/import of the data, and a demo reset.
- Rules in the app: only Monday to Friday count. A request that overlaps an old one, or asks for more days than are left, is refused with a clear message.
- Next ideas: leave types (holiday / sick), half days, a calendar view, real sign-in with a server.
- Important: the data is saved only inside the browser (localStorage), so each company's data is NOT private from other companies yet. That needs a server and a database later — the rules of this hackathon do not allow one.
- Every change is committed and pushed, so the live page updates.
- Live link: https://aishift-test.github.io/it2-s025/my-project/
