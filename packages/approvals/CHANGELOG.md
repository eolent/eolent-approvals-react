# @eolent/approvals

## Unreleased

### Added

- The package skeleton: `createApprovalsClient` (typed from the golden OpenAPI description of eolent-approvals-dotnet), `ApprovalsClientProvider`, `approvalsModule` and `approvalsMessages` (English and Czech). The screens follow in later changes.
- **My approvals** (`MyApprovalsPage`, route `/approvals`, menu entry `approvals.menu.inbox`, no permission): the steps that wait for the signed-in person, with the deadline, an overdue badge and the delegation they decide under, and the **decision dialog** (`DecisionDialog`): approve, or reject with a required comment. Refusals of the backend are shown by their title and a step that is out of date reloads the list.
