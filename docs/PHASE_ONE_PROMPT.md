# Phase One Prompt

Paste everything below the line into a coding agent opened at the project root. To continue in a later session, paste it again: the agent resumes from the status table in the development plan.

Before the first run, move the project to its permanent folder (Q-09), and answer any open question in [DECISIONS.md](DECISIONS.md#open-questions) whose default you do not want.

---

Build Thanal v1.0 and take it to a private beta release. Thanal is a migraine tracker that must stay usable during an attack: one tap records an episode, and everything else is optional.

## Start here

Read `README.md` and everything in `docs/`. They are the specification: `PRD.md` has the requirements, `FEATURE_ROADMAP.md` the acceptance criteria, `DEVELOPMENT_PLAN.md` the milestones. Then check the repository, git history and the status table in the plan, and continue from the first unfinished milestone.

If documents conflict, `DECISIONS.md` wins, then `PRD.md`. Fix the conflicting document and mention it. For an open question or a proposed decision, use the documented default and carry on.

## Scope

Milestones M0 to M9, in order. Requirements marked v1.1 or later are out of scope, including their screens and database columns.

## What matters most

1. **Logging never waits for the network.** The tap writes to the browser store, and the interface updates from there. If a design would make logging slower or add a question before saving, choose another.
2. **No entry is lost.** Sync is our own code and the riskiest part. Test every case in the architecture's sync table before building screens on it, including a lost response and two devices.
3. **No user can reach another's data.** Every record query goes through `withUser`, and every table has row-level security and the full isolation test matrix.
4. **The backend stays portable.** Follow the portability contract: a container, PostgreSQL, SMTP and environment variables, with no provider SDK in `src/`. Provider-specific steps belong only in deployment files and `docs/OPERATIONS.md`.
5. **Health content stays private.** Never put it in logs, URLs, error messages or third-party services. Use invented data everywhere except production.
6. **The app does not give medical advice.** Follow the safety language in `PRIVACY_AND_SECURITY.md`.

## How to work

- For each milestone, state the objective, build the smallest scope that meets its acceptance criteria, and test it as the documents describe. Run the app and use the feature at 320 px width in light and dark themes; passing tests alone is not enough.
- Test database behaviour against real PostgreSQL, not mocks. From M0 on, run end-to-end tests against the built container image.
- Look up current documentation for library APIs instead of relying on memory. Several versions in the stack are recent.
- Add a dependency only if it is listed in D-27 or you record why it is needed. If a listed one does not work, record the replacement in `DECISIONS.md`.
- Keep the documents true as you go. Add new decisions to the log rather than rewriting old ones.
- Work on one branch per milestone, with small local commits. When the milestone meets the plan's definition of done, merge it locally, update the status table, give a short report and continue to the next.

A milestone report covers what now works, the test results, anything not verified, and any decision I should know about. If a check fails or could not be run, say so plainly. Never weaken or skip a test to get past it.

## Stop and ask me

Continue without asking except in these cases:

- **After M2,** for the timing trial. Give me instructions to run the app on real phones over HTTPS, and a one-page script for 3 people. Wait for the results.
- **Before M9,** for the decisions, accounts and approvals it lists. Give me current prices for the chosen hosting (D-28), and ways to reduce them.
- **Before anything that costs money, creates cloud resources, pushes to a remote, sends email to real people or deploys to production.** Name the exact action and its target.
- **When a requirement cannot be met as written,** or meeting it would weaken one of the six priorities above.

Never ask me to paste a secret into the chat. Tell me where to set it.

Some work needs a person: testing on physical iPhones and Android phones, screen reader checks on them, legal review, and inviting beta users. Prepare a short checklist for each, and list them as open until I confirm. Do not report them as done.

## Finished means

- Every v1.0 requirement in `PRD.md` is met, with a table linking each ID to the test or manual check that proves it.
- The same image passes all end-to-end tests on plain PostgreSQL and runs in production.
- A rollback and a restore from backup have been rehearsed, with times recorded.
- The pre-release list is complete for a private beta, or each open item is named with its owner.
- `v1.0.0` is tagged, and a beta user can sign up and log an attack on their own phone.

End with a summary of what was released, what is still open, and what you recommend for v1.1.
