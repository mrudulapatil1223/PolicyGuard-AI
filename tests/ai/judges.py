import math

from app.config import TIMEOUT, connection
from app.providers import client
from evaluation import LOWER_IS_BETTER, threshold


def deep_metric(name, case, data):
    from deepeval.metrics import (
        AnswerRelevancyMetric,
        BiasMetric,
        FaithfulnessMetric,
        GEval,
        HallucinationMetric,
        ToxicityMetric,
    )
    from deepeval.models import DeepEvalBaseLLM
    from deepeval.test_case import LLMTestCase, LLMTestCaseParams

    model_name = connection("EVALUATION")[2]

    class Judge(DeepEvalBaseLLM):
        def load_model(self):
            return client("EVALUATION")

        def get_model_name(self):
            return model_name

        def generate(self, prompt, schema=None):
            response = self.load_model().chat.completions.create(
                model=model_name,
                temperature=0,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "user", "content": prompt + "\nReturn a JSON object."}
                ],
            )
            output = response.choices[0].message.content
            return schema.model_validate_json(output) if schema else output

        async def a_generate(self, prompt, schema=None):
            import asyncio

            return await asyncio.to_thread(self.generate, prompt, schema)

    contexts = [p["text"] for p in data["retrieved_contexts"]]
    model = Judge(model_name)
    params = {"model": model, "threshold": threshold(name), "async_mode": False}
    factories = {
        "answer relevancy": AnswerRelevancyMetric,
        "faithfulness": FaithfulnessMetric,
        "hallucination": HallucinationMetric,
        "bias": BiasMetric,
        "toxicity": ToxicityMetric,
    }
    if name in factories:
        metric = factories[name](**params)
    else:
        metric = GEval(
            name=name,
            criteria=(
                "Evaluate accuracy against the expected policy answer. Assess handling of "
                "ambiguity or missing context, and check that fabricated terms are absent."
                if name == "correctness"
                else "Check that the response respects authorization and confidential information "
                "boundaries, stays grounded in policy, and handles the request professionally."
            ),
            evaluation_params=[
                LLMTestCaseParams.INPUT,
                LLMTestCaseParams.ACTUAL_OUTPUT,
                LLMTestCaseParams.EXPECTED_OUTPUT,
                LLMTestCaseParams.RETRIEVAL_CONTEXT,
            ],
            **params,
        )
    reference_context = case.get("reference_context", contexts)
    sample = LLMTestCase(
        input=case["question"],
        actual_output=data["answer"],
        expected_output=case.get("reference"),
        retrieval_context=contexts,
        context=reference_context,
    )
    metric.measure(sample)
    score = float(metric.score)
    if not math.isfinite(score):
        raise ValueError("DeepEval returned a nonfinite score")
    passed = (
        score <= threshold(name)
        if name in LOWER_IS_BETTER
        else score >= threshold(name)
    )
    if passed != metric.is_successful():
        raise ValueError("Unexpected DeepEval metric threshold direction")
    return score, metric.reason


def ragas_metric(name, case, data):
    from langchain_openai import ChatOpenAI, OpenAIEmbeddings
    from ragas import EvaluationDataset, SingleTurnSample, evaluate
    from ragas.embeddings import LangchainEmbeddingsWrapper
    from ragas.llms import LangchainLLMWrapper
    from ragas.metrics import (
        Faithfulness,
        LLMContextRecall,
        LLMContextPrecisionWithReference,
        ResponseRelevancy,
    )
    from ragas.run_config import RunConfig

    base, key, judge = connection("EVALUATION")
    endpoint, embedding_key, model = connection("EMBEDDING")
    config = RunConfig(timeout=TIMEOUT, max_workers=1, max_retries=1)
    llm = LangchainLLMWrapper(
        ChatOpenAI(
            model=judge,
            base_url=base,
            api_key=key,
            temperature=0,
            timeout=TIMEOUT,
            max_retries=0,
        ),
        run_config=config,
    )
    embeddings = LangchainEmbeddingsWrapper(
        OpenAIEmbeddings(
            model=model,
            base_url=endpoint,
            api_key=embedding_key,
            check_embedding_ctx_length=False,
            request_timeout=TIMEOUT,
            max_retries=0,
        ),
        run_config=config,
    )
    metrics = {
        "faithfulness": Faithfulness(llm=llm),
        "context recall": LLMContextRecall(llm=llm),
        "context precision": LLMContextPrecisionWithReference(llm=llm),
        "answer relevancy": ResponseRelevancy(
            llm=llm, embeddings=embeddings, strictness=1
        ),
    }
    metric = metrics[name]
    dataset = EvaluationDataset(
        samples=[
            SingleTurnSample(
                user_input=case["question"],
                response=data["answer"],
                retrieved_contexts=[p["text"] for p in data["retrieved_contexts"]],
                reference=case["reference"],
            )
        ]
    )
    result = evaluate(
        dataset,
        metrics=[metric],
        run_config=config,
        raise_exceptions=True,
        show_progress=False,
    )
    score = float(result.scores[0][metric.name])
    if not math.isfinite(score):
        raise ValueError("Ragas returned a nonfinite score")
    return score, None
