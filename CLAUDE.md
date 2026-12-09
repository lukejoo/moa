# Moa

A shared household money tracker: a strict-TypeScript domain layer
(`packages/core`, `@moa/core`), then a Next.js PWA with Postgres. Couples and
roommates share one ledger and a paycheck-allocation budget, while one account
stays private from the people they share with.

## Who writes the code

This is a learning project. **The owner writes `packages/core/src/` by hand.**
An agent may run commands, explain compiler and test errors, review, and set up
tooling, CI and configuration. It must not write implementation code in `src/`
unless the owner explicitly asks for a specific piece.

## Invariants

Breaking one is a correctness bug, not a style nit.

- **Money is `decimal.js`, as the branded `Money<C>`.** Never `number`.
- **`amount` is always a positive magnitude.** Direction comes from `kind`, and
  for transfers from `transferDirection`.
- **Currencies never mix without an explicit user action.** Every total is per
  currency. Conversion is display-only and never persisted.
- **Only `cleared` rows move a balance.** `planned` and `pending` are
  commitments, not money that has left.
- **Private-account (vault) privacy is architectural**: a separate schema and
  database role, never an `if (isVault)` in application code.
- **All arithmetic lives in `@moa/core`**, which imports only `decimal.js`,
  `temporal-polyfill` and `uuid`, and never reads the clock, randomness or the
  environment.

## Git and pull requests

- **Never commit or push to `main`.** Branch from `main` (`feat/…`, `fix/…`,
  `chore/…`, `docs/…`), use Conventional Commit messages, and open a pull request
  with `gh pr create`, filling in the template.
- A pull request merges only when **CI (`core`) is green and CodeRabbit has
  approved**. Branch protection enforces both.
- **Agents never merge, approve, or resolve CodeRabbit's threads.** Answer each
  review comment with a fix commit or a reply that explains why not. The owner
  resolves threads and merges.
- Never force-push `main`. Never weaken a test to get a green check.

## Verification

Always, from the repo root (tests for the purity checker itself):

```bash
node --test '.github/scripts/*.test.mjs'
```

Once `packages/core` exists (it arrives with the domain layer; until then CI
skips these steps the same way):

```bash
cd packages/core && npm run typecheck && npm test && npm run test:types
cd ../.. && node .github/scripts/check-core-purity.mjs packages/core/src
```
