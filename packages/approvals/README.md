# @eolent/approvals

The screens of the Approvals module: **My approvals** with the decision dialog, an approval panel that other modules put on a record page, the delegations of the signed-in person and the read-only flows. It is a frontend module for the Eolent shell: routes, menu entries, the permissions of the backend manifest, and texts in English and Czech.

An add-on module of [Eolent](https://github.com/eolent/eolent), the open-source modular framework for multi-tenant business applications (hub ADR 0013). It is released from its own repository, together with the .NET module of the same name ([eolent-approvals-dotnet](https://github.com/eolent/eolent-approvals-dotnet)) and with the same version. It is built on the kit (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), which it takes as peer dependencies at the same minor version: `0.2.x` of this package works with a `0.2` kit and a `0.2` backend.

```bash
npm install @eolent/approvals
```

The backend needs the Approvals module (`Eolent.Approvals` on nuget.org).

```tsx
import {
  createApprovalsClient,
  ApprovalsClientProvider,
  approvalsMessages,
  approvalsModule,
} from "@eolent/approvals";

const approvalsClient = createApprovalsClient({
  baseUrl: "https://api.example.com",
  getToken: () => session.getToken(),
}); // the options of createClient of @eolent/api-client
registry.register(approvalsModule());
catalog.register("approvals", approvalsMessages);
// <ApprovalsClientProvider client={approvalsClient}> around the shell
```

## How it appears in an application

The module does not render a page of its own. An Eolent application's web project draws one shell, `Shell` of `@eolent/shell`: the header, the menu, and the page of the current address. A frontend module hands the shell a description of its screens.

1. **The backend has the module.** The application's host references `Eolent.Approvals` and adds the module, so the API serves its operations and its permissions exist.
2. **Install the package** in the web project: `npm install @eolent/approvals` (the kit is already there).
3. **Register it** in `src/modules/index.ts`: `registry.register(approvalsModule())` and `catalog.register("approvals", approvalsMessages)`.
4. **Give it its client** in `src/App.tsx`: wrap the `<Shell>` in `<ApprovalsClientProvider client={createApprovalsClient(options)}>`, with the same options (`baseUrl`, `getToken`) as the application's own client.

## API

### `@eolent/approvals`

- `createApprovalsClient` (function): Creates the client of a backend with the Approvals module; the options are those of `createClient` of `@eolent/api-client`.
- `ApprovalsClient` (type): The typed client, generated from `openapi/approvals.v1.json`.
- `ApprovalsComponents` (type): The schemas of the OpenAPI description.
- `ApprovalsFilterableProperties` (type): The properties each list can be filtered by (`x-eolent-filterable`).
- `ApprovalsSortableProperties` (type): The properties each list can be sorted by (`x-eolent-sortable`).
- `ApprovalsOperations` (type): The operations of the OpenAPI description.
- `ApprovalsPaths` (type): The paths of the OpenAPI description.
- `ApprovalsClientProvider` (function): Gives the screens of the module the client of the backend.
- `MissingClientError` (class): Thrown when a screen is used without its `ApprovalsClientProvider`.
- `useClient` (function): The client of the nearest provider.
- `approvalsMessages` (value): The texts of the screens, English and Czech; every key starts with `approvals.`.
- `approvalsModule` (function): The frontend module for the registry of the shell: routes, menu entries and permissions.

Licence: Apache-2.0.
