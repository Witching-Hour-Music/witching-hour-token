# Contributing

This repository is the Base `hOUR` token, bridge, and related tooling for the hOUR Chain project family.

## Before you change code

1. Read [`README.md`](README.md) for current status and related repositories.
2. Do not change deployed contract logic, on-chain addresses, or recorded deployment files unless the change is an intentional, reviewed deployment update.
3. Do not commit `.env` files, private keys, seed phrases, or exported signer keys.

## Local checks

```bash
npm ci
npm run compile
npm test
```

`npm test` runs Hardhat contract tests and `test/socialfi-intent.test.mjs`.

## Pull requests

- Keep contract behavior, public integration exports, and deployment config unchanged unless the pull request is specifically about those surfaces.
- Describe what changed and how you tested it.
- If you update docs that mention live chain state, cite a Base read or a file under `deployments/`.

## License

A repository license has not been settled. See the License section in [`README.md`](README.md). Do not assume reuse terms until the owner adds a `LICENSE` file.
