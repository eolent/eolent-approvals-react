# eolent-approvals-react

The React implementation of the **Approvals** add-on module of [Eolent](https://github.com/eolent/eolent): the npm package [`@eolent/approvals`](packages/approvals/README.md), the screens of **My approvals** with its decision dialog, the approval panel for a record page, delegations and the read-only flows, as a frontend module for the Eolent shell.

It is an add-on, not part of the kit (hub ADR 0013): it is built on the kit's published packages (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui` from [eolent-react](https://github.com/eolent/eolent-react)), which it takes as peer dependencies, and it is released together with the .NET module, [eolent-approvals-dotnet](https://github.com/eolent/eolent-approvals-dotnet), with the same version. Its API types are generated from that repository's golden OpenAPI description.

**Status: alpha.** Version `0.2.0-alpha.19`, released together with the Eolent kit and the .NET module of the same version (hub ADR 0024). Alpha means the API may still change; see the [changelog](packages/approvals/CHANGELOG.md).

| Version of `@eolent/approvals` | Kit (`@eolent/*`)         | Backend (`Eolent.Approvals`) |
| ------------------------------ | ------------------------- | ---------------------------- |
| `0.2.0-alpha.19`               | `>=0.2.0-alpha.16 <0.3.0` | `0.2.0-alpha.19`             |

How to use it is in the [package README](packages/approvals/README.md). How to work on it is in [`AGENTS.md`](AGENTS.md). Licence: Apache-2.0.

## How it appears in an application

The module does not render a page of its own. An Eolent application's web project draws one shell, `Shell` of `@eolent/shell`: the header, the menu, and the page of the current address. A frontend module hands the shell a description of its screens.

1. **The backend has the module.** The application's host references `Eolent.Approvals` and adds the module, so the API serves its operations and its permissions exist.
2. **Install the package** in the web project: `npm install @eolent/approvals` (the kit is already there).
3. **Register it** in `src/modules/index.ts`: `registry.register(approvalsModule())` and `catalog.register("approvals", { ...approvalsMessages, ...approvalsLanguages })`.
4. **Give it its client** in `src/App.tsx`: wrap the `<Shell>` in `<ApprovalsClientProvider client={createApprovalsClient(options)}>`, with the same options (`baseUrl`, `getToken`) as the application's own client.
