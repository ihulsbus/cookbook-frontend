"""Healthy once Authentik has applied the blueprints: the services read the OIDC settings when they start."""

import json
import os
from urllib.request import Request, urlopen

BASE = "http://localhost:9100"

urlopen(f"{BASE}/application/o/cookbook-web/.well-known/openid-configuration", timeout=5)

request = Request(
    f"{BASE}/api/v3/core/users/?username=bob",
    headers={"Authorization": f"Bearer {os.environ['AUTHENTIK_BOOTSTRAP_TOKEN']}"},
)
if not json.load(urlopen(request, timeout=5))["results"]:
    raise SystemExit("the test users do not exist yet")
