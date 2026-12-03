# NOTES

- Current project: `my-project/` — a Leave Tracker for the company CF. It starts at `my-project/index.html`. The Day 1 landing page is saved and still live at its own link, and is not touched any more.
- The team: Apurv (Founder), Sonia (GM) and Bhaskar (Deliverables Manager) can approve. Sonia reports to Apurv. Maglina, Alex and Anupam report to Sonia. Bill and Dikshant report to Bhaskar.
- Who sees what: a manager only sees requests from the people below them in their own line, so Apurv does not see Dikshant's request. On the dashboard Apurv and Sonia see the whole company, and Bhaskar sees only his two people. Each card in the People tab has a Job title, days a year, "Can approve leaves" and "Can see the whole company".
- Done: demo sign-in (no passwords yet), apply and withdraw leave, approve, reject or undo, a dashboard with a Team filter, search, sorting, CSV download, export/import of the data, and a demo reset.
- Rules in the app: only Monday to Friday count. A request that overlaps an old one, or asks for more days than are left, is refused with a clear message.
- Next ideas: leave types (holiday / sick), half days, a calendar view, real sign-in with a server.
- Important: the data is saved only inside the browser (localStorage), so each company's data is NOT private from other companies yet. That needs a server and a database later — the rules of this hackathon do not allow one.
- Live link: https://aishift-test.github.io/it2-s025/my-project/
