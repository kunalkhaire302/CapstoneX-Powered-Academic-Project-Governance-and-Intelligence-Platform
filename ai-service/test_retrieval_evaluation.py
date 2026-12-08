import pytest
from evaluate_retrieval import evaluate


def test_cutoff_and_missing_hits_count_in_the_denominator():
    judgments = {"a": {"relevant_project_ids": ["r", "s"]}, "b": {"relevant_project_ids": ["u"]}}
    reports = {"a": {"model_version": "test", "similar_projects": [{"id": "x"}, {"id": "r"}, {"id": "s"}]},
               "b": {"model_version": "test", "similar_projects": []}}
    result = evaluate(judgments, reports, 2)
    assert result["mean_recall_at_k"] == 0.25
    assert result["mean_reciprocal_rank_at_k"] == 0.25
    assert result["queries"] == 2


def test_incomplete_evaluation_is_rejected():
    with pytest.raises(ValueError):
        evaluate({"missing": {"relevant_project_ids": ["x"]}}, {}, 5)
