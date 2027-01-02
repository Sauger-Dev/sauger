# CI Rulesets and External Checks

Local workflows live in `.github/workflows/*.yml` and are cross-checked against `scripts/pr-gate.py` by `scripts/test-pr-gate.py`. This file records only the external GitHub settings not stored in Git.

## External checks

The `Standards / ...` checks are local: `.github/workflows/baseline.yml` calls its job `Standards` and runs `.github/workflows/standards.yml`, whose jobs are `Repository baseline` (required files exist) and `Pull request hygiene` (a pull request title is a Conventional Commit). GitHub joins the two names, so renaming either job changes the required contexts below. `issue-triage.yml` still calls the shared `Artic0din/devkit` workflow. No GitHub App reviewers are required.

## `main` branch ruleset

Configured in GitHub (`Settings > Rules > Rulesets > main`, outside Git). Required status check contexts:

- `All build and test checks`
- `Package and sign .wgt`
- `API v2 guard and automation script tests`
- `Gitleaks secret scan`
- `Standards / Repository baseline`
- `Standards / Pull request hygiene`

`scripts/pr-gate.py` additionally requires each individual build/UI shard job, plus zero unresolved review threads.

## Safely renaming a required check

Changing a job `name:` that the `main` ruleset requires will block the rename PR and open PRs unless coordinated across the workflow, the GitHub ruleset, and `REQUIRED_CHECKS` in `scripts/pr-gate.py`:

- **Staged switch (preferred):** add the new check alongside the old one, update the GitHub ruleset and `scripts/pr-gate.py` `REQUIRED_CHECKS` to require the new name once PRs report it, then remove the old check in a follow-up PR.
- **Direct switch (administrator bypass required):** update the workflow job name and `scripts/pr-gate.py` `REQUIRED_CHECKS` in one PR, merge it with an authorized administrator ruleset bypass (since `main` still requires the old check until the merge lands), and immediately update the ruleset context name in GitHub Settings.
