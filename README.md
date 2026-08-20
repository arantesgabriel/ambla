# AMBLA

AMBLA is a Collaborative Travel Companion: **Travel better, not faster.**

## Requirements

- Node.js 24
- Corepack with pnpm 11.19.0

## Workspace

```text
apps/
├── web
├── api
└── worker

packages/
├── application
├── config
├── contracts
├── database
├── domain
├── integrations
├── test-support
└── ui
```

Install once with `corepack enable && pnpm install`. The pinned lockfile is authoritative in CI.

## Commands

```text
pnpm dev                 run the three development runtimes
pnpm lint                lint every workspace
pnpm typecheck           strict TypeScript checks
pnpm test                unit and tooling smoke tests
pnpm test:integration    integration tests
pnpm build               build web, API, worker, and packages
pnpm check:architecture  enforce the framework-independent Domain boundary
pnpm scan:secrets        scan the checkout for credential signatures
pnpm scan:dependencies   fail on high/critical dependency advisories
pnpm verify              run the local, network-independent PR correctness gates
```

`pnpm scan:dependencies` queries the package advisory registry and is therefore kept separate from the network-independent `pnpm verify` aggregate command. GitHub Actions runs both.
