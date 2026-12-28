## Agent guidance

- **Issue tracker:** Issues are local Markdown files under `.scratch/`; follow the [issue tracker conventions](docs/agents/issue-tracker.md).
- **Domain docs:** This repository uses the single-context layout; follow the [domain documentation guidance](docs/agents/domain.md).
- **Evals:** `evals/` measures Pi with web access alone against web access plus this checkout's rfc extension; see [evals/README.md](evals/README.md) or the `run-evals` skill before changing prompts, retrieval, or tool output.
- **Merging:** Merging a pull request to main is routine once its checks are green. Merging a release-please pull request is not: ask first, since it publishes.
