# ADR 0016 — One step, then push

Status: Accepted. James asked for this on 14 December 2026.

## What we decided

Build one step from `docs/BUILD_PLAN.md`, commit it, and push `main` to https://github.com/jmitchell238/leafguard. Do not start the next step until James says to continue. Do not force-push, and do not rename the repo.

The checklist in the build plan is still the order. Beads (`lg-…`) record the same steps and what each one is for. Close the bead in the same breath as the commit.

## Why

James reviews each step on a real screen. The GitHub copy has to match the PC, because that is what GitHub Pages publishes and what the next session should trust.

## What this means

`origin` is `git@github.com:jmitchell238/leafguard.git`. After the step's commit, `git push origin main`. Never `git push --force`. The Pages workflow runs on that push. Beads travel with the repo as `.beads/issues.jsonl`. The local database under `.beads/embeddeddolt/` stays uncommitted.
