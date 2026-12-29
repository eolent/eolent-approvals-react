# @eolent/approvals

## Unreleased

## 0.2.0-alpha.20

**Upgrade from `0.2.0-alpha.19`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.20`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.20` (hub ADR 0024). The peer range of `@eolent/shell` is unchanged (`>=0.2.0-alpha.16 <0.3.0`). Built on the kit `0.2.0-alpha.20`.

- Released with every kernel release at the kernel's version (hub ADR 0024); the package itself did not change.

## 0.2.0-alpha.19

**Upgrade from `0.2.0-alpha.18`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.19`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.19` (hub ADR 0024). The peer range of `@eolent/shell` is unchanged (`>=0.2.0-alpha.16 <0.3.0`). Built on the kit `0.2.0-alpha.19`.

- Released with every kernel release at the kernel's version (hub ADR 0024); the package itself did not change.

## 0.2.0-alpha.18

**Upgrade from `0.2.0-alpha.17`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.18`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.18` (hub ADR 0024). The peer range of `@eolent/shell` is now `>=0.2.0-alpha.16 <0.3.0` (see Changed below). Built on the kit `0.2.0-alpha.18`.

### Added

- The screens in German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese and Simplified Chinese: lazy files exported as `approvalsLanguages`, machine drafts that are unreviewed. Register `{ ...approvalsMessages, ...approvalsLanguages }` and the catalog loads a language when the person chooses it.

### Changed

- **Breaking:** the peer range of `@eolent/shell` is now `>=0.2.0-alpha.16 <0.3.0`: the first release with the language picker and lazy languages. **Breaking for applications on the kit `0.2.0-alpha.6` to `0.2.0-alpha.15`:** raise the kit to `0.2.0-alpha.16` or later first (this version needs it to install).

## 0.2.0-alpha.17

**Upgrade from `0.2.0-alpha.15`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.17`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.17` (hub ADR 0024). The peer range `>=0.2.0-alpha.6 <0.3.0` is unchanged. Built on the kit `0.2.0-alpha.17`.

### Changed

- Raised to the kit `0.2.0-alpha.17`. No change in the screens or in the API they call.

## 0.2.0-alpha.15

**Upgrade from `0.2.0-alpha.13`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.15`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.15` (hub ADR 0024). The peer range `>=0.2.0-alpha.6 <0.3.0` is unchanged. Built on the kit `0.2.0-alpha.15`.

### Changed

- The golden OpenAPI copy and the generated types are refreshed from eolent-approvals-dotnet: each declared error response has its own description instead of the summary of the operation. No change of behaviour.

## 0.2.0-alpha.13

**Upgrade from `0.2.0-alpha.9`:** raise `@eolent/approvals` and the kit (`@eolent/api-client`, `core`, `shell`, `ui`) to `0.2.0-alpha.13`, together with the .NET module `Eolent.Approvals` `0.2.0-alpha.13` (hub ADR 0024). The peer range `>=0.2.0-alpha.6 <0.3.0` is unchanged. Built on the kit `0.2.0-alpha.13`; the copy of the golden OpenAPI description equals that of the .NET release (it already held the Idempotency-Key changes below).

### Changed

- The panel's request details (requested, requested by, decided) stand in one column on a phone and in three from the small breakpoint up, so a person's name is no longer broken in the middle of a word on a narrow screen.
- Approve, Reject and Withdraw send an `Idempotency-Key` (the backend takes it on decide and withdraw), so a double click or a retry after a lost answer is one decision, not a `409`. The same key is kept for retries of the same decision and renewed when the decision changes. The golden OpenAPI copy and the generated types are refreshed from eolent-approvals-dotnet.

### Added

- `ApprovalsClientProvider` takes two optional values only the host knows: `personName`, a reader of a person's display name by id (people are shown by name in the panel, My approvals and the delegations, each id read once; without it the short id as before), and `currentUserId`, the signed-in person (so Withdraw is set once, not on every `ApprovalPanel`; the panel's own prop still wins). New type `PersonNameReader`.
- The flows page writes the calendar of a deadline in words (`approvals.calendar.*`: Monday to Friday, Czech or US public holidays) and shows a calendar a newer backend added as it is.

## 0.2.0-alpha.9

The first release: the screens of the Approvals add-on for the Eolent kit, at the version of the kit and of the .NET module (hub ADR 0024). Built on the kit `0.2.0-alpha.9`; the peer range `>=0.2.0-alpha.6 <0.3.0` is unchanged.

### Added

- The package skeleton: `createApprovalsClient` (typed from the golden OpenAPI description of eolent-approvals-dotnet), `ApprovalsClientProvider`, `approvalsModule` and `approvalsMessages` (English and Czech). The screens follow in later changes.
- **My approvals** (`MyApprovalsPage`, route `/approvals`, menu entry `approvals.menu.inbox`, no permission): the steps that wait for the signed-in person, with the deadline, an overdue badge and the delegation they decide under, and the **decision dialog** (`DecisionDialog`): approve, or reject with a required comment. Refusals of the backend are shown by their title and a step that is out of date reloads the list.
- **`ApprovalPanel`**: the approvals of one record for a page of another module. It shows the requests of the subject (state, steps with their state, approvers and deadline, decisions with comments) and a Withdraw button for the requester of a pending request. New message keys `approvals.panel.*`, `approvals.withdraw.*`, `approvals.requestState.*`, `approvals.stepState.*`, `approvals.rule.*`, `approvals.outcome.*`.
- **Delegations** (`DelegationsPage`, route `/approvals/delegations`, no permission): list, create (a delegate, a date range, optional flows; a delegator too with `Approvals.Delegations.Manage`) and remove with a question. **Flows** (`FlowsPage`, route `/approvals/flows`, permission `Approvals.Flows.Read`): the flows of the application, read only. Menu entries `approvals.menu.delegations` (group `settings`) and `approvals.menu.flows` (group `administration`). New message keys `approvals.delegations.*` and `approvals.flows.*`.

### Fixed

- The decision dialog of My approvals had no space between its parts (the record, flow and step, the comment field and the buttons ran together), and its buttons covered the help or error text of the comment field. Found by running the screens in a browser against the purchase-request sample.
