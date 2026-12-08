"""Evaluate saved similarity results against independently reviewed project IDs."""
import argparse
import json
from pathlib import Path


def keyed_rows(path):
    rows = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        key = row["query_id"]
        if not isinstance(key, str) or not key or key in rows:
            raise ValueError("Each input needs unique nonempty query IDs")
        rows[key] = row
    return rows


def evaluate(judgments, reports, k):
    if not judgments or judgments.keys() != reports.keys() or k < 1:
        raise ValueError("Use a positive cutoff and the same nonempty query set in both inputs")
    versions = {report["model_version"] for report in reports.values()}
    if len(versions) != 1 or not all(isinstance(v, str) and v.strip() for v in versions):
        raise ValueError("Evaluate a single recorded model version at a time")
    recall = reciprocal_rank = 0.0
    for query, label in judgments.items():
        relevant_ids = label["relevant_project_ids"]
        if not isinstance(relevant_ids, list) or not relevant_ids:
            raise ValueError("Each judged query needs at least one relevant project ID")
        relevant = set(relevant_ids)
        ranked = [project["id"] for project in reports[query]["similar_projects"]]
        if not all(isinstance(item, str) and item.strip() for item in [*ranked, *relevant]):
            raise ValueError("Expected nonempty string project IDs")
        if len(ranked) != len(set(ranked)):
            raise ValueError("A report returned duplicate project IDs")
        hits = [i for i, project in enumerate(ranked[:k], 1) if project in relevant]
        recall += len(hits) / len(relevant)
        if hits:
            reciprocal_rank += 1 / hits[0]
    count = len(judgments)
    return {"model_version": versions.pop(), "queries": count, "k": k,
            "mean_recall_at_k": recall / count, "mean_reciprocal_rank_at_k": reciprocal_rank / count}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--judgments", type=Path, required=True)
    parser.add_argument("--reports", type=Path, required=True)
    parser.add_argument("--k", type=int, default=5)
    args = parser.parse_args()
    print(json.dumps(evaluate(keyed_rows(args.judgments), keyed_rows(args.reports), args.k)))
