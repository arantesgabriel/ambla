# Issue tracker: Local Markdown

Issues and specs for this repository live as Markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`.
- The spec is `.scratch/<feature-slug>/spec.md`.
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` in dependency order.
- Each issue records its state in a `Status:` line near the top.
- Comments and implementation notes append under an `## Comments` heading.

## When a skill says "publish to the issue tracker"

Create the corresponding Markdown file under `.scratch/<feature-slug>/`.

## When a skill says "fetch the relevant ticket"

Read the referenced file in full, including its comments.

## Blocking and frontier

- Record blocking edges in a `Blocked by:` line near the top of every ticket.
- A ticket is ready when all listed blockers have status `done` and it is not already claimed.
- Work ready tickets in milestone and dependency order, recalculating the frontier after each completion.

GitHub Issues are preferred when valid repository credentials become available. Switching trackers requires rerunning `setup-matt-pocock-skills`.
