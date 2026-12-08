# Story-to-Screen Studio API

FastAPI service — projects CRUD, auth check, health route, mock Model Router
(Weeks 1-2). See `docs/API.md` for the endpoint list and `docs/QUALITY-BAR.md`
for the regression gate.

```sh
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
PYTHONPATH=. .venv/bin/uvicorn app.main:app --reload   # http://localhost:8000/health
PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:. python3 -m pytest tests -q
```

Demo mode (`DEMO_AUTH=true`, default): any Bearer token is the demo user and
the demo project loads from `seed/demo-four-gitas/`. With a Supabase project,
set `DEMO_AUTH=false` + `SUPABASE_JWT_SECRET` and the JWT is verified.
