<!--
SPDX-FileCopyrightText: 2026 the Eclipse BaSyx Authors

SPDX-License-Identifier: MIT
-->

# Contributing to the BaSyx TypeScript SDK

Thanks for your interest in this project. The BaSyx TypeScript SDK is part of
[Eclipse BaSyx](https://projects.eclipse.org/projects/dt.basyx).

## Eclipse Contributor Agreement

Before your contribution can be accepted, you need to sign the
[Eclipse Contributor Agreement (ECA)](https://www.eclipse.org/legal/eca/). Sign it with the same email address that you
use as the author of your commits. The `eclipsefdn/eca` check on each pull request verifies this.

## Running the Checks Locally

Use the Node.js version from `.nvmrc` (`nvm use`) and run the same checks as CI:

```bash
pnpm install
pnpm format:check
pnpm lint:check
pnpm type-check
pnpm build
pnpm bundle
pnpm test:unit
```

The integration tests need the BaSyx components from `ci/docker-compose.yml`. `pnpm test:integration` starts and stops
them with Docker.

## Generated Clients

The clients in `src/generated` are created by OpenAPI Generator from the specifications in `openapi`, with the `gen-*`
scripts in `package.json`. Do not edit them by hand: change the specification and generate the client again.

## Licensing

The code is licensed under the [MIT License](LICENSE), see [NOTICE.md](NOTICE.md). The specifications in `openapi` and
the clients generated from them are adapted from the IDTA AAS API specification and are licensed under CC-BY-4.0.

The repository follows the [REUSE](https://reuse.software/) specification. Start every new file with an SPDX header like
the files next to it, for example:

```ts
// SPDX-FileCopyrightText: 2026 the Eclipse BaSyx Authors
//
// SPDX-License-Identifier: MIT
```

Files that can not carry a comment (JSON, AASX, test data) get their license in [REUSE.toml](REUSE.toml). Check it with:

```bash
pip install reuse
reuse lint
```

## Dependencies

Do not add a runtime dependency without discussing it in an issue first. Every third-party dependency that ends up in
the published package has to be cleared through the Eclipse Foundation's intellectual property process and listed in
[NOTICE.md](NOTICE.md).

## Pull Requests

1. Open an issue for larger changes so the approach can be discussed first.
2. Create a feature branch (in your fork, or in this repository if you are a committer).
3. Write commit messages with a short subject that says what the change does and use the body to explain why it is
   needed.
4. Open a pull request against `main` and link the related issue.
5. Make sure the CI, REUSE and ECA checks pass.

## Reporting Security Issues

Do not report vulnerabilities in public issues. Follow [SECURITY.md](SECURITY.md) instead.

## Questions

Open an [issue](https://github.com/eclipse-basyx/basyx-typescript-sdk/issues) if you have a question or want to discuss
a change.
