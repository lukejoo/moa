# Moa (모아)

A shared household money tracker. Couples and roommates record transactions into
one ledger, run a paycheck-allocation budget, and see whether they're
overspending, while one account stays private from the people they share with.

**Status:** early. The domain layer (`packages/core`, strict TypeScript) is the
first thing being built; the web app (Next.js PWA with Postgres) comes after it.

## How it's built

- **Strict TypeScript**, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`
  and `erasableSyntaxOnly`. Money is a branded `decimal.js` type, so the compiler
  refuses to add dollars to won.
- **Test-first.** Every change lands with its tests, including type-level tests
  that prove invalid code fails to compile.
- **Every change is a pull request.** CI must pass, and an AI reviewer
  ([CodeRabbit](https://coderabbit.ai)) must approve before anything merges to
  `main`.

## License

[MIT](LICENSE)
