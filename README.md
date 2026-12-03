# HealthTracker App

Course project for **CSET-455 Agile Software Development** (Lab 6) — a mobile app that lets
users log steps, sleep and water, see progress charts and sync their data to the server.

Work is planned in Jira (project **HTA**, board *HTA board*). Every branch, commit message and
pull request title starts with the Jira issue key (for example `HTA-6`) so the
**GitHub for Jira** app links the code to the story's *Development* panel.

## Definition of Done (code stories)
A story may move to **Done** only when all of these are true:
1. Code is on a branch named `HTA-<key>-<short-name>` and reviewed in a pull request whose title starts with the issue key.
2. The linked pull request is **merged** into `main` (Jira automation moves the story to Done on merge).
3. Acceptance criteria in the Jira story are met and checked by QA on the merged build.
4. No open bugs of priority High or above linked to the story.
## Browser prototype

Run `python -m http.server 8000` and open http://localhost:8000. Log steps, sleep and water for a date, review the seven-day chart, and export your entries as CSV. Choose an existing date to edit its entry. This app keeps a local copy. On Vercel, generate a recovery key, back up your entries, then enter the key on another device and restore. Entries are encrypted before upload. Keep the recovery key safe because it cannot be recovered.

The deployment requires a connected private Vercel Blob store. Vercel provides the server-only `BLOB_READ_WRITE_TOKEN`.
