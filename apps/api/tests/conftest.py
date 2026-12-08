"""Regression suite — Weeks 1-2 proven-good basics.

Runs with plain pytest (stdlib-only core) anywhere:
    PYTHONPATH=apps/api python3 -m pytest apps/api/tests -q

- test_seed.py / test_store.py / test_router.py run everywhere (no fastapi).
- test_api_http.py needs fastapi + httpx installed; it SKIPS with a clear
  message when they are missing (this shell has no PyPI access, so the HTTP
  layer is verified by py_compile + the Vercel smoke check until CI runs it).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
