import type { ApprovalsPaths } from "./api.ts";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
type JsonCreated<Op> = Op extends { responses: { 201: { content: { "application/json": infer B } } } }
  ? B
  : never;
type JsonRequest<Op> = Op extends { requestBody: { content: { "application/json": infer B } } } ? B : never;

/** An approval request as the API shows it: the subject, its state, the steps it runs on (a snapshot of its flow) and the decisions taken. */
export type RequestResponse = JsonBody<ApprovalsPaths["/api/v1/approvals/requests/{requestId}"]["get"]>;
/** One step of a request: its index, name, rule (`any` or `all`), state, deadline and the people who may decide it. */
export type StepResponse = RequestResponse["steps"][number];
/** One decision: the person, `onBehalfOf` when a delegate decided, the outcome and the comment. */
export type DecisionResponse = RequestResponse["decisions"][number];
/** What the owning module says about the record being approved: module, entity type, id, title and a link to it. */
export type SubjectResponse = RequestResponse["subject"];
/** A step of a request that is waiting for the signed-in person (`GET /api/v1/approvals/inbox`). */
export type InboxItemResponse = JsonBody<ApprovalsPaths["/api/v1/approvals/inbox"]["get"]>["items"][number];
/** A delegation as the API shows it. */
export type DelegationResponse = JsonBody<
  ApprovalsPaths["/api/v1/approvals/delegations"]["get"]
>["items"][number];
/** A flow as the application declared it (read only), with its steps. */
export type FlowResponse = JsonBody<ApprovalsPaths["/api/v1/approvals/flows"]["get"]>["items"][number];
/** One step of a flow as the flows page shows it. */
export type FlowStepResponse = FlowResponse["steps"][number];

/** The body of a decision (`POST .../actions/decide`). */
export type DecideBody = JsonRequest<
  ApprovalsPaths["/api/v1/approvals/requests/{requestId}/actions/decide"]["post"]
>;
/** The body of a new delegation. */
export type DelegationBody = JsonRequest<ApprovalsPaths["/api/v1/approvals/delegations"]["post"]>;
/** The delegation the create call answers with. */
export type CreatedDelegation = JsonCreated<ApprovalsPaths["/api/v1/approvals/delegations"]["post"]>;

/** The outcomes of a decision. */
export const outcomes = ["approve", "reject"] as const;
export type Outcome = (typeof outcomes)[number];

/**
 * The error codes of the backend that mean the screen shows an old state (the step moved on, the person already decided, the request is no longer pending) or that the rule of the module refuses the
 * person; the screens show their problem (title and detail) as the backend wrote them and, for the first group, reload what they show.
 */
export const staleCodes: ReadonlySet<string> = new Set([
  "Approvals.Requests.StepChanged",
  "Approvals.Requests.AlreadyDecided",
  "Approvals.Requests.NotPending",
]);
