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
catalog.register("approvals", { ...approvalsLanguages, approvalsMessages, ...approvalsLanguages });
// <ApprovalsClientProvider client={approvalsClient}> around the shell
```

## How it appears in an application

The module does not render a page of its own. An Eolent application's web project draws one shell, `Shell` of `@eolent/shell`: the header, the menu, and the page of the current address. A frontend module hands the shell a description of its screens.

1. **The backend has the module.** The application's host references `Eolent.Approvals` and adds the module, so the API serves its operations and its permissions exist.
2. **Install the package** in the web project: `npm install @eolent/approvals` (the kit is already there).
3. **Register it** in `src/modules/index.ts`: `registry.register(approvalsModule())` and `catalog.register("approvals", { ...approvalsMessages, ...approvalsLanguages })`.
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
- `ApprovalsClientProvider` (function): Gives the screens of the module the client of the backend, and optionally `personName` (reads a person's display name by id; without it people are shown by a short id) and `currentUserId` (the signed-in person, who sees Withdraw on their own requests).
- `PersonNameReader` (type): The function a host gives as `personName`: `(id, signal) => Promise<string>`; each id is read once.
- `MissingClientError` (class): Thrown when a screen is used without its `ApprovalsClientProvider`.
- `useClient` (function): The client of the nearest provider.
- `ApprovalPanel` (function): The approvals of one record for a page of another module: the requests of the subject (`GET /api/v1/approvals/requests` filtered by `subject.module`, `subject.entityType` and `subject.entityId`, newest first), each with its state, steps (state, approvers, deadline), decisions with comments, and a Withdraw button (with a question first) for the requester while it is pending. Props: `subject`, `currentUserId` (shows Withdraw to the requester only; without it the backend refuses anyone else), `onChanged`, `level`. It has no submit button: starting a request is the owning module's job.
- `ApprovalSubject` (type): The record a panel is about: `module`, `entityType`, `entityId`.
- `DelegationsPage` (function): The delegations: list, create and remove (`GET`, `POST` and `DELETE /api/v1/approvals/delegations`). A person delegates to another person for a date range, optionally for named flows; with `Approvals.Delegations.Manage` they may also name another delegator. Route `/approvals/delegations`, no permission (everyone manages their own).
- `delegationState` (function): Where a delegation stands on a day (`YYYY-MM-DD`): `upcoming`, `active` (both ends included) or `ended`.
- `parseFlows` (function): The flow names of a text field (separated by commas or line breaks, trimmed, without repeats); none is `null`, meaning every flow.
- `manageDelegations` (value): The permission `Approvals.Delegations.Manage`, for managing other people's delegations.
- `FlowsPage` (function): The flows the application declared, read only (`GET /api/v1/approvals/flows`): version, steps, rule, roles, the settings that name users, deadline in working days with its calendar, skip condition and escalation. Route `/approvals/flows`, permission `Approvals.Flows.Read`.
- `readFlows` (value): The permission `Approvals.Flows.Read` of the flows page.
- `DelegationResponse` (type): A delegation as the API shows it.
- `FlowResponse` (type): A flow with its steps, as the flows page shows it.
- `FlowStepResponse` (type): One step of a flow.
- `MyApprovalsPage` (function): **My approvals**: the steps that wait for the signed-in person (`GET /api/v1/approvals/inbox`) with a Decide button per step. Route `/approvals`, no permission: deciding is not a permission, the inbox holds only the person's own steps.
- `DecisionDialog` (function): The decision dialog of one inbox step (open while `item` is given): approve, or reject with a required comment (up to 2000 characters), `POST .../actions/decide` with the step index. The problem of a refusal (own request, agent, step changed, already decided, not pending) is shown by its title; `onChanged` runs after a decision and when the screen was out of date.
- `SubjectTitle` (function): The title of the approved record, a link when the owning module gave one (see `safeHref`).
- `PersonId` (function): A person as the API names them, by id only: the name when the host gave a `personName` reader, otherwise the first eight characters, with the whole id as the title.
- `safeHref` (function): A link of the owning module as a safe `href`: a path of the application or an `http(s)` address, else undefined.
- `RequestResponse` (type): An approval request as the API shows it, with its steps and decisions.
- `StepResponse` (type): One step of a request.
- `DecisionResponse` (type): One decision of a request.
- `SubjectResponse` (type): The record being approved: module, entity type, id, title and link.
- `InboxItemResponse` (type): A step that waits for the signed-in person.
- `approvalsLanguages` (value): The other languages of the Approvals screens, one lazy file each (German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese, Simplified Chinese; machine drafts, unreviewed): register with `catalog.register("approvals", { ...approvalsMessages, ...approvalsLanguages })` and the catalog loads a language when the person chooses it. Needs `@eolent/shell` 0.2.0-alpha.16 or later.
- `approvalsMessages` (value): The texts of the screens, English and Czech; every key starts with `approvals.`.
- `approvalsModule` (function): The frontend module for the registry of the shell: routes, menu entries and permissions.

Licence: Apache-2.0.
