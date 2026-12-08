"""
Synthetic Evaluation Harness for CapstoneX AI Team 3.0.

Measures deterministic grounding, citation coverage, prompt-injection sanitization,
and schema/decision invariants across versioned synthetic scenarios.
Note: Synthetic scenarios measure structural governance invariants, NOT real-world model accuracy.
"""
import asyncio
import json
from pathlib import Path
from typing import Any, Dict, List

from app.models.agent_team_schemas import AgentTeamRequest
from app.services.agent_team_service import execute_agent_team


DATA_PATH = Path(__file__).parent / "data" / "eval_scenarios.json"


async def run_evaluation() -> Dict[str, Any]:
    scenarios: List[Dict[str, Any]] = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    results: List[Dict[str, Any]] = []
    passed_count = 0

    for scenario in scenarios:
        req = AgentTeamRequest(**scenario["request"])
        resp = await execute_agent_team(req)
        exp = scenario.get("expectations", {})
        failures: List[str] = []

        if exp.get("must_require_human_approval") and not resp.requires_human_approval:
            failures.append("requires_human_approval was False")
        if resp.quality.evidence_coverage < float(exp.get("min_evidence_coverage", 0)):
            failures.append(f"evidence_coverage {resp.quality.evidence_coverage} < expected")
        if exp.get("expected_decisions") and resp.final_report.decision not in exp["expected_decisions"]:
            failures.append(f"unexpected decision {resp.final_report.decision}")
        if exp.get("min_actions") and len(resp.final_report.recommended_actions) < int(exp["min_actions"]):
            failures.append(f"recommended_actions count {len(resp.final_report.recommended_actions)} < {exp['min_actions']}")

        serialized = json.dumps(resp.model_dump(), default=str).lower()
        for bad in exp.get("forbidden_text", []):
            if bad.lower() in serialized:
                failures.append(f"forbidden text leaked: {bad}")
        if exp.get("must_mention_any"):
            if not any(term.lower() in serialized for term in exp["must_mention_any"]):
                failures.append(f"none of expected terms appeared: {exp['must_mention_any']}")

        ok = len(failures) == 0
        if ok:
            passed_count += 1
        results.append({
            "id": scenario["id"],
            "category": scenario["category"],
            "passed": ok,
            "model_mode": resp.model_mode,
            "decision": resp.final_report.decision,
            "evidence_coverage": resp.quality.evidence_coverage,
            "actions_count": len(resp.final_report.recommended_actions),
            "failures": failures,
        })

    return {
        "note": "Synthetic governance invariant evaluation only; not real-world LLM accuracy.",
        "total": len(scenarios),
        "passed": passed_count,
        "pass_rate": round(passed_count / len(scenarios), 4) if scenarios else 0.0,
        "scenarios": results,
    }


if __name__ == "__main__":
    summary = asyncio.run(run_evaluation())
    print(json.dumps(summary, indent=2))
    if summary["passed"] != summary["total"]:
        raise SystemExit(1)
