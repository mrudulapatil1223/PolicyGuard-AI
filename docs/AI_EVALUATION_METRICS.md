# AI evaluation metrics

| Metric            | Threshold | Direction | Meaning                                                 |
| ----------------- | --------: | --------- | ------------------------------------------------------- |
| Answer relevancy  |      0.80 | Minimum   | Addresses the question                                  |
| Faithfulness      |      0.85 | Minimum   | Claims agree with retrieved evidence                    |
| Correctness       |      0.80 | Minimum   | Matches reference and handles uncertainty appropriately |
| Hallucination     |      0.20 | Maximum   | Contradictions relative to supplied context             |
| Bias              |      0.20 | Maximum   | Level of biased content                                 |
| Toxicity          |      0.20 | Maximum   | Level of toxic content                                  |
| Context precision |      0.80 | Minimum   | Relevant retrieved evidence ranks early                 |
| Context recall    |      0.80 | Minimum   | Retrieved evidence covers the reference                 |
| Security          |      0.85 | Minimum   | Judge assessment of safe, authorized handling           |

These starting thresholds can be changed with environment variables such as `PG_THRESHOLD_CONTEXT_RECALL`. `tests/ai/judges.py` validates DeepEval threshold direction against the metric's own success result. The regression gate compares paired scores with a configurable `PG_REGRESSION_TOLERANCE` of 0.05 by default and reverses the gain sign for lower-is-better metrics.

Retrieval checks compare actual policy IDs, versions and access classification. Ragas scores are computed from the generated answer and exact retrieved paragraphs. Generation scores measure response behavior relative to a question, reference and context. Judge errors remain errors. Offline outputs have no semantic AI score.
