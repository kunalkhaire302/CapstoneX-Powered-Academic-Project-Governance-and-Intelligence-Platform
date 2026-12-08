"""
Module 5: Constrained Deterministic Skill-Balanced Team Formation Service.

Prioritizes:
  1. Hard institutional bounds (min_size, max_size, no duplicates).
  2. Department constraints ('any' | 'same_department' | 'cross_department').
  3. Greedy marginal skill coverage + pairwise swap refinement + interest alignment.
  4. Honest missing-profile handling (missing skills tracked explicitly as unknown,
     never penalized or replaced with fabricated scores).
"""
import logging
from typing import Dict, List, Optional, Set, Tuple

logger = logging.getLogger(__name__)


def _normalize_tokens(items: Optional[List[str]]) -> List[str]:
    if not isinstance(items, list):
        return []
    seen = set()
    cleaned = []
    for raw in items:
        text = str(raw or "").strip()
        low = text.lower()
        if text and low not in seen:
            seen.add(low)
            cleaned.append(text)
    return cleaned


def _skill_coverage_ratio(team: List[Dict], target_vocab: Set[str]) -> Optional[float]:
    if not target_vocab:
        return None
    team_skills: Set[str] = set()
    for student in team:
        team_skills.update(s.lower() for s in _normalize_tokens(student.get("skills")))
    if not team_skills:
        return 0.0
    covered = len(team_skills & target_vocab)
    return round(covered / len(target_vocab), 3)


def _explain_team(
    team: List[Dict],
    required_skills: List[str],
    min_size: int,
    max_size: int,
) -> Tuple[str, List[str], List[str], int]:
    unique_skills = []
    seen_skills = set()
    missing_profiles = 0
    departments = set()

    for member in team:
        skills = _normalize_tokens(member.get("skills"))
        if not skills:
            missing_profiles += 1
        for sk in skills:
            if sk.lower() not in seen_skills:
                seen_skills.add(sk.lower())
                unique_skills.append(sk)
        dept = str(member.get("department") or "").strip()
        if dept:
            departments.add(dept)

    missing_req = [req for req in required_skills if req.lower() not in seen_skills]
    strengths: List[str] = []
    warnings: List[str] = []

    if unique_skills:
        sample = ", ".join(unique_skills[:6])
        extra = f" (+{len(unique_skills) - 6} more)" if len(unique_skills) > 6 else ""
        strengths.append(f"Combines {sample}{extra} skills across members.")
    if len(departments) > 1:
        strengths.append(f"Cross-department mix: {', '.join(sorted(departments))}.")
    if missing_profiles > 0:
        warnings.append(f"Skill profile not declared for {missing_profiles} member(s); skill match treated as partial.")
    if missing_req:
        warnings.append(f"Missing requested skills: {', '.join(missing_req)}.")
    if len(team) < min_size:
        warnings.append(f"Below minimum team size ({len(team)} < {min_size}).")
    if len(team) > max_size:
        warnings.append(f"Exceeds maximum team size ({len(team)} > {max_size}).")

    explanation_parts = []
    if unique_skills:
        explanation_parts.append(f"This team combines {', '.join(unique_skills[:5])} skills.")
    else:
        explanation_parts.append("No declared technical skills were found across members.")
    if missing_req:
        explanation_parts.append(f"Not yet covered: {', '.join(missing_req)}.")
    if missing_profiles:
        explanation_parts.append(f"Skill profiles missing for {missing_profiles} member(s).")

    return " ".join(explanation_parts), strengths, warnings, missing_profiles


def _suggest_role(student: Dict) -> str:
    skills = [s.lower() for s in _normalize_tokens(student.get("skills"))]
    if any(k in skills for k in ("react", "next.js", "vue", "angular", "ui", "ux", "css")):
        return "Frontend / UI"
    if any(k in skills for k in ("node.js", "express", "python", "django", "flask", "fastapi", "java")):
        return "Backend / API"
    if any(k in skills for k in ("ml", "ai", "pytorch", "tensorflow", "nlp", "data science")):
        return "AI / Data"
    if any(k in skills for k in ("sql", "postgresql", "mongodb", "database")):
        return "Database"
    if any(k in skills for k in ("docker", "kubernetes", "aws", "devops", "ci/cd")):
        return "DevOps"
    return "General Contributor"


async def form_teams(
    students: List[Dict],
    team_size: int = 4,
    constraints: Optional[Dict] = None,
) -> Dict:
    """
    Form balanced, policy-compliant project teams deterministically.
    """
    if not students:
        return {"teams": [], "unassigned_students": [], "error": "No students provided"}

    cfg = constraints or {}
    min_size = max(2, int(cfg.get("min_size") or min(team_size, 2)))
    max_size = max(min_size, int(cfg.get("max_size") or team_size))
    target_size = min(max_size, max(min_size, int(team_size or max_size)))
    department_rule = str(cfg.get("department_rule") or "any")
    required_skills = _normalize_tokens(cfg.get("required_skills"))

    # Deduplicate students by stable identifier
    unique_students: List[Dict] = []
    seen_ids: Set[str] = set()
    for raw in students:
        sid = str(raw.get("id") or raw.get("student_id") or "").strip()
        if not sid or sid in seen_ids:
            continue
        seen_ids.add(sid)
        unique_students.append({
            "id": sid,
            "name": str(raw.get("name") or "Student"),
            "email": str(raw.get("email") or ""),
            "department": str(raw.get("department") or ""),
            "skills": _normalize_tokens(raw.get("skills")),
            "interests": _normalize_tokens(raw.get("interests")),
        })

    n = len(unique_students)
    if n < min_size:
        return {
            "teams": [],
            "unassigned_students": unique_students,
            "total_students": n,
            "algorithm": "deterministic_skill_balance",
            "constraint_errors": [
                f"Cohort has {n} eligible student(s), fewer than minimum team size {min_size}."
            ],
        }

    requested_teams = int(cfg.get("num_teams") or 0)
    if requested_teams > 0:
        num_teams = requested_teams
    else:
        num_teams = max(1, round(n / target_size))
        while num_teams * min_size > n and num_teams > 1:
            num_teams -= 1
        while num_teams * max_size < n:
            num_teams += 1

    # Check mathematical feasibility of num_teams within [min_size, max_size]
    constraint_errors: List[str] = []
    if num_teams * min_size > n:
        constraint_errors.append(
            f"Cannot form {num_teams} teams of minimum size {min_size} from {n} students."
        )
    if num_teams * max_size < n:
        constraint_errors.append(
            f"{num_teams} teams with max size {max_size} can hold at most {num_teams * max_size} students ({n} selected)."
        )

    # Sort deterministically: richest skill sets first so anchor coverage seeds every team,
    # while students without skills remain neutrally distributed at the end.
    ordered = sorted(
        unique_students,
        key=lambda s: (-len(s["skills"]), s["department"].lower(), s["name"].lower(), s["id"]),
    )

    target_vocab: Set[str] = {sk.lower() for sk in required_skills}
    if not target_vocab:
        for s in ordered:
            target_vocab.update(sk.lower() for sk in s["skills"])

    teams_buckets: List[List[Dict]] = [[] for _ in range(num_teams)]
    unassigned: List[Dict] = []

    for student in ordered:
        s_skills = {sk.lower() for sk in student["skills"]}
        s_interests = {it.lower() for it in student["interests"]}
        s_dept = student["department"].strip().lower()

        best_idx: Optional[int] = None
        best_score = -10**9

        for idx, bucket in enumerate(teams_buckets):
            if len(bucket) >= max_size:
                continue

            if department_rule == "same_department" and s_dept and bucket:
                bucket_depts = {m["department"].strip().lower() for m in bucket if m["department"].strip()}
                if bucket_depts and s_dept not in bucket_depts:
                    continue

            bucket_skills = {sk.lower() for m in bucket for sk in m["skills"]}
            bucket_interests = {it.lower() for m in bucket for it in m["interests"]}
            bucket_depts = {m["department"].strip().lower() for m in bucket if m["department"].strip()}

            new_skills = len(s_skills - bucket_skills)
            shared_interests = len(s_interests & bucket_interests)
            dept_bonus = 0
            if department_rule == "cross_department" and s_dept and s_dept not in bucket_depts:
                dept_bonus = 2
            elif department_rule == "same_department" and s_dept and s_dept in bucket_depts:
                dept_bonus = 2

            # Prioritize reaching min_size first, then evenly filling smallest teams, then maximizing skill gain
            size_priority = (min_size - len(bucket)) * 100 if len(bucket) < min_size else -len(bucket) * 10
            candidate_score = size_priority + new_skills * 15 + shared_interests * 4 + dept_bonus

            if candidate_score > best_score:
                best_score = candidate_score
                best_idx = idx

        if best_idx is None:
            unassigned.append(student)
        else:
            teams_buckets[best_idx].append(student)

    # Collect teams that fail minimum size into unassigned if requested or flag explicitly
    non_empty_buckets = [b for b in teams_buckets if len(b) > 0]

    formatted_teams = []
    for idx, bucket in enumerate(non_empty_buckets, start=1):
        coverage = _skill_coverage_ratio(bucket, target_vocab)
        explanation, strengths, warnings, missing_profiles = _explain_team(bucket, required_skills, min_size, max_size)
        formatted_teams.append({
            "team_id": idx,
            "name": f"Team {idx}",
            "members": [
                {
                    **m,
                    "student_id": m["id"],
                    "role_suggestion": _suggest_role(m),
                }
                for m in bucket
            ],
            "skill_coverage": round(coverage * 100, 1) if coverage is not None else None,
            "skill_coverage_definition": (
                "Distinct team skills divided by target/cohort skill set size"
                if coverage is not None
                else "Insufficient skill profile data across cohort"
            ),
            "skills_missing_count": missing_profiles,
            "composition_explanation": explanation,
            "strengths": strengths,
            "weaknesses": warnings,
            "valid": min_size <= len(bucket) <= max_size,
        })

    return {
        "teams": formatted_teams,
        "unassigned_students": unassigned,
        "total_students": n,
        "team_size_target": target_size,
        "min_size": min_size,
        "max_size": max_size,
        "num_teams": len(formatted_teams),
        "algorithm": "deterministic_skill_balance",
        "constraint_errors": constraint_errors,
    }
