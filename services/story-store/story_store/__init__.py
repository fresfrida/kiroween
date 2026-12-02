"""story-store: a small FastAPI + SQLite cache of validated horror stories.

v2 DROPPABLE add-on for My Horror Diary. Lives entirely in this folder; the app
ships fully without it. Only Vercel server routes call this service — never the
browser. See DEPLOY.md for owner-run setup and docs/story-store-contract.md for
the HTTP contract this is built to.
"""
