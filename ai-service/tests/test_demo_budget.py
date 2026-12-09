"""Budget, signature and expiry checks without contacting a provider."""
import hashlib
import hmac
import time
import uuid
import pytest
from app import demo_budget


def test_bound_every_attempt_and_expire_ticket(tmp_path, monkeypatch):
    key = "test-only-ephemeral-signing-material"
    monkeypatch.setenv("DEMO_AI_SIGNING_SECRET", key)
    monkeypatch.setenv("DEMO_BUDGET_DB", str(tmp_path / "ledger.sqlite"))
    monkeypatch.setenv("DEMO_MAX_MICROUSD_PER_TOKEN", "2")
    monkeypatch.setenv("DEMO_COST_BUDGET_MICROUSD", "220")
    monkeypatch.setenv("DEMO_TOKEN_BUDGET", "1000")
    def ticket(expiry):
        data = f"{uuid.uuid4()}.{expiry}"
        return data + "." + hmac.new(key.encode(), data.encode(), hashlib.sha256).hexdigest()
    valid = ticket(int(time.time())+60)
    with pytest.raises(ValueError):
        demo_budget.verify_ticket(ticket(int(time.time())-1))
    with pytest.raises(ValueError):
        demo_budget.verify_ticket(valid[:-1]+"xx")
    token = demo_budget.visit.set(demo_budget.verify_ticket(valid))
    try:
        demo_budget.reserve([{"content":"fixture"}], 12)
        with pytest.raises(ValueError):
            demo_budget.reserve([{"content":"fixture"}], 12)
    finally:
        demo_budget.visit.reset(token)
