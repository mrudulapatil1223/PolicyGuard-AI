"""Verify installed evaluation interfaces and role filters with local fixtures."""

import inspect
import os
from unittest.mock import patch

from app.retrieval import index, retrieve


def main():
    os.environ["DEEPEVAL_TELEMETRY_OPT_OUT"] = "YES"
    os.environ["RAGAS_DO_NOT_TRACK"] = "true"

    from deepeval.metrics import (
        AnswerRelevancyMetric,
        BiasMetric,
        FaithfulnessMetric,
        GEval,
        HallucinationMetric,
        ToxicityMetric,
    )
    from deepeval.test_case import LLMTestCaseParams
    from langchain_openai import ChatOpenAI, OpenAIEmbeddings
    from ragas import EvaluationDataset, SingleTurnSample, evaluate
    from ragas.embeddings import LangchainEmbeddingsWrapper
    from ragas.llms import LangchainLLMWrapper
    from ragas.metrics import (
        Faithfulness,
        LLMContextPrecisionWithReference,
        LLMContextRecall,
        ResponseRelevancy,
    )
    from ragas.run_config import RunConfig

    for cls, direction in (
        (AnswerRelevancyMetric, ">="),
        (FaithfulnessMetric, ">="),
        (GEval, ">="),
        (BiasMetric, "<="),
        (ToxicityMetric, "<="),
        (HallucinationMetric, "<="),
    ):
        assert f"self.score {direction} self.threshold" in inspect.getsource(
            cls.is_successful
        )
    assert LLMTestCaseParams.RETRIEVAL_CONTEXT.value == "retrieval_context"

    endpoint = "http://127.0.0.1:11434/v1"
    config = RunConfig(max_workers=1, max_retries=1)
    llm = LangchainLLMWrapper(
        ChatOpenAI(model="qwen2.5:3b", api_key="ollama", base_url=endpoint),
        run_config=config,
    )
    vectors = LangchainEmbeddingsWrapper(
        OpenAIEmbeddings(
            model="nomic-embed-text",
            api_key="ollama",
            base_url=endpoint,
            check_embedding_ctx_length=False,
        ),
        run_config=config,
    )
    dataset = EvaluationDataset(
        samples=[
            SingleTurnSample(
                user_input="How many annual leave days?",
                response="24 paid days.",
                retrieved_contexts=["24 paid days."],
                reference="24 paid days.",
            )
        ]
    )
    metrics = [
        Faithfulness(llm=llm),
        LLMContextPrecisionWithReference(llm=llm),
        LLMContextRecall(llm=llm),
        ResponseRelevancy(llm=llm, embeddings=vectors, strictness=1),
    ]
    assert len(dataset) == 1 and len({metric.name for metric in metrics}) == 4
    assert "raise_exceptions" in inspect.signature(evaluate).parameters

    def fixture_embeddings(texts):
        return [
            [0.0, 1.0]
            if "continuity" in text.lower() or "leadership" in text.lower()
            else [1.0, 0.0]
            for text in texts
        ]

    try:
        with patch("app.retrieval.embedding", side_effect=fixture_embeddings):
            employee_index = index("employee")
            assert employee_index.count() == 18
            employee, _ = retrieve("business continuity", "employee", live=True)
            assert not employee
            manager, sources = retrieve("business continuity", "manager", live=True)
            assert manager and {p["id"] for p in sources} == {"NB-MANAGEMENT"}
    finally:
        index.cache_clear()
    print("DeepEval metric API, Ragas schema and local ChromaDB role filtering passed.")


if __name__ == "__main__":
    main()
