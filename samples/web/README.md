# Approvals sample host

A small Vite + React application that mounts `@eolent/approvals` against the purchase-request sample of [eolent-approvals-dotnet](https://github.com/eolent/eolent-approvals-dotnet) (`samples/Eolent.Samples.PurchaseRequests`), so the screens can be run and looked at in a browser. It is a tool for the people who work on the package: it is not published, not part of the package, and not covered by `pnpm check:packages`.

What it does:

- a sign-in picker: it fetches `GET /demo/tokens` of the sample and offers its people (ann, bob, carol, dave, erin) as buttons;
- registers `approvalsModule()` and `approvalsMessages` the way an application does, and gives the shell an `ApprovalsClientProvider`, so the shell serves **My approvals** with the decision dialog (`/approvals`), the **Delegations** page and the read-only **Approval flows** page;
- a module of its own, **Purchase requests** (`/purchase-requests`): a form that submits a request to the sample (`POST /demo/purchase-requests`), and a page of one request with the kit's `ApprovalPanel` (the host passes `currentUserId`, the `sub` of the token). The link of an inbox step (`/purchase-requests/<id>`) opens that page.

## Run it

Start the sample backend (its README has the commands: PostgreSQL in Docker on port 55432, a mail catcher on SMTP port 1025, `ASPNETCORE_ENVIRONMENT=Development`, `ASPNETCORE_URLS=http://127.0.0.1:5188`), then:

```bash
pnpm install
pnpm --filter @eolent/approvals-sample-web dev   # http://127.0.0.1:5175
```

The dev server proxies `/api` and `/demo` to the sample, so the browser talks to one origin and the sample needs no CORS. `APPROVALS_SAMPLE_URL` names another address of the sample.

The sample is for Development only: its tokens come from a test issuer, the host keeps the picked token in `sessionStorage`, and a real application signs in with an identity provider.

## What was checked in a browser

Run against the sample at its main flow, in Chrome through the Claude Code browser pane (December 2026, kit `0.2.0-alpha.8`):

| Flow                                                                       | Result                                                                                                                            |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| ann submits "Standing desks, 800 EUR"                                      | works; the panel shows Pending, the two steps (Budget owner current, Finance waiting), Withdraw for ann                           |
| bob: My approvals lists it, Decide, Reject without a comment               | works; the comment is required, the error shows                                                                                   |
| bob approves                                                               | works; the inbox empties, the step moves to Finance                                                                               |
| carol (Finance) approves with a comment                                    | works; the request is Approved, the panel shows both steps, both decisions and the comment; the sample's request shows `approved` |
| a second request (300 EUR): Finance is skipped; bob rejects with a comment | works; the request shows `rejected`                                                                                               |
| a third request: ann Withdraw, with its question                           | works; the panel shows Withdrawn and the steps Cancelled and Skipped                                                              |
| bob creates a delegation to carol, then removes it                         | works; it is listed Active, then gone                                                                                             |
| the flows page                                                             | works; `purchase-request` version 1, its two steps, roles, deadline, Escalates and Can be skipped                                 |
| the mails of the sample                                                    | the mail catcher got "Approval needed" for bob                                                                                    |

Found and fixed: the decision dialog had no spacing and its footer covered the field's help text (PR "DecisionDialog: space between the parts of the form").

Seen, not changed here:

- A person who is not the requester sees "No approval has been requested for this record." in the panel of a record they approved: the backend lists requests per requester unless the caller has `Approvals.Requests.Read` (the sample does not grant it).
- The `DialogFooter` of `@eolent/ui` covers the last 24px of the form above it (the help of the last field in the new-delegation dialog); it is the kit's.
- The shell marks the menu entry `/approvals` (My approvals) as current on `/approvals/delegations` and `/approvals/flows` too, because it matches by path prefix.
- The deadline of a step shows the calendar key, for example `1 working day (workingDays)`.
