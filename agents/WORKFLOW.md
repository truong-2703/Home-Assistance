# Quy trình điều phối đa agent

## Nguồn sự thật
GitHub issues, PRs, commits và các tài liệu đã được duyệt là lịch sử chung. Không phụ thuộc vào bộ nhớ của một model. Mỗi agent đọc AGENTS.md và đúng định nghĩa vai trò trước khi bắt đầu.

## Task contract (CTO giao việc)
- ID/Issue, mục tiêu, bối cảnh, priority, acceptance criteria.
- Repo, base=develop, base SHA, feature branch, role, allowed paths, files shared with other agents.
- Dependencies, non-goals, required tests, security/hardware risk, rollback, human approval if needed.

## Handoff (agent trả kết quả)
- Task ID, role, branch, commit SHA/PR URL (nếu có).
- Summary, changed files, interface changes, test command + result (PASS/FAIL/NOT RUN/BLOCKED).
- Findings, unresolved risks, rollback steps, next owner, question for human.
- Status: PLANNED -> READY -> IN_PROGRESS -> REVIEW -> OWNER_APPROVAL -> DONE; BLOCKED when needed. DONE only after agreed acceptance and owner-approved merge. Never fabricate status.

## Scheduling
CTO first verifies actual develop and plans dependency order. Default is one writing agent at a time on a task branch in the owner's main checkout. Parallelize only when the owner asks, with disjoint scopes and separate worktrees/branches. Core owns site profiles and `tools/build.py`; IoT owns firmware; Twin owns UI; DevSecOps owns CI/deploy; QA owns independent review/tests; BA owns product analysis and never writes repository files. For user-facing work, CTO asks BA to analyse needs before agreeing scope with the owner; the owner approves requirements, a separate documentation task records them in `docs/product/`, and QA checks the build against those owner-approved requirements. Coordinate shared files via task contracts. QA reviews the actual branch or PR diff and evidence; CTO resolves priorities and sends approval request to owner. If runtime lacks subagent dispatch, use explicit prompts, not simulated agent results.

## Initial backlog (proposed, not completed)
- P0 CTO/QA: baseline develop, inventory, generator/config checks, CI evidence.
- P0 DevSecOps: demo vs production credentials, secure provisioning and branch rules proposal.
- P0 Core/IoT: verify entity contracts and first LED node on a bench with human approval.
- P1 Twin: verify state sync, unavailable states and mobile interactions.
- P1 DevSecOps/QA: Pi deployment design, backup/restore/rollback and pilot acceptance.

## Execution gates
Before dispatch, record task branch, checkout path, base SHA, mode (read-only or write), and approved tool/credential scope. Read-only review works against the stopped writer's diff or a pinned commit SHA without writable credentials (only exception: OPERATIONS.md, owner's machine). The worker returns its diff and tests; an authorized publisher verifies the branch, allowed paths and diff, commits, and with owner approval pushes only the task feature branch. The owner checks out the branch and merges it into develop with `git merge --no-ff`, or through a PR for risky changes. QA testing and QA review must be distinct sessions; no self-review. A host that cannot guarantee isolation or permissions may only be used for planning with supplied read-only data. See OPERATIONS.md.
