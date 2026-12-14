// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApprovalPanel } from "./index.ts";
import { Wrapper, fakeClient, problem, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
stubDialogs();

const requester = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const approver = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const delegator = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const subject = { module: "purchasing", entityType: "purchase-request", entityId: "42" };

function request(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    flow: "purchasing-order",
    flowVersion: 2,
    subject: { ...subject, title: "Laptops for the team", link: null },
    state: "pending",
    requestedBy: requester,
    currentStep: 1,
    createdAt: "2026-12-01T09:00:00Z",
    decidedAt: null,
    steps: [
      { index: 0, name: "Manager", rule: "any", state: "approved", dueAt: null, assignees: [approver] },
      {
        index: 1,
        name: "Budget owner",
        rule: "all",
        state: "current",
        dueAt: "2026-12-10T16:00:00Z",
        assignees: [approver, delegator],
      },
      { index: 2, name: "Director", rule: "any", state: "waiting", dueAt: null, assignees: [delegator] },
    ],
    decisions: [
      {
        id: "d1",
        step: 0,
        decidedBy: approver,
        onBehalfOf: delegator,
        outcome: "approve",
        comment: "Fine by me",
        decidedAt: "2026-12-02T10:00:00Z",
      },
    ],
    version: "v1",
    ...overrides,
  };
}

function mount(
  answers: Parameters<typeof fakeClient>[0],
  props: { currentUserId?: string; onChanged?: () => void } = {},
): ReturnType<typeof fakeClient> {
  const fake = fakeClient(answers);
  render(
    <Wrapper client={fake.client}>
      <ApprovalPanel subject={subject} {...props} />
    </Wrapper>,
  );
  return fake;
}

describe("the approval panel", () => {
  it("asks for the requests of the subject, newest first", async () => {
    const { calls } = mount({ "GET /api/v1/approvals/requests": () => ({ items: [], nextCursor: null }) });
    expect(await screen.findByText("No approval has been requested for this record.")).toBeTruthy();
    expect(calls[0]?.options).toMatchObject({
      filter: {
        "subject.module": "purchasing",
        "subject.entityType": "purchase-request",
        "subject.entityId": "42",
      },
      sort: ["-createdAt"],
    });
  });

  it("shows the state, the steps with their approvers and deadline, and the decisions with their comments", async () => {
    mount({ "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }) });
    expect(await screen.findByRole("heading", { name: /purchasing-order/ })).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    const steps = within(screen.getByRole("table", { name: "Steps" }));
    expect(steps.getAllByRole("row")).toHaveLength(4);
    expect(steps.getByText("Budget owner")).toBeTruthy();
    expect(steps.getByText("Every approver")).toBeTruthy();
    expect(steps.getByText("Current")).toBeTruthy();
    expect(steps.getByText("Waiting")).toBeTruthy();
    // The approvers are shown by id, short, and the deadline as a date.
    expect(steps.getAllByText("bbbbbbbb").length).toBeGreaterThan(0);
    expect(steps.getByText(/2026/)).toBeTruthy();
    const decisions = within(screen.getByRole("table", { name: "Decisions" }));
    expect(decisions.getByText("Manager")).toBeTruthy();
    expect(decisions.getByText("Fine by me")).toBeTruthy();
    expect(decisions.getByText("for")).toBeTruthy();
    expect(decisions.getByText("cccccccc")).toBeTruthy();
  });

  it("shows a value a newer backend added as it is", async () => {
    mount({
      "GET /api/v1/approvals/requests": () => ({
        items: [request({ state: "expired" })],
        nextCursor: null,
      }),
    });
    expect(await screen.findByText("expired")).toBeTruthy();
  });

  it("offers Withdraw to the requester of a pending request only", async () => {
    mount(
      {
        "GET /api/v1/approvals/requests": () => ({
          items: [
            request(),
            request({ id: "22222222-2222-4222-8222-222222222222", state: "approved", decidedAt: "x" }),
          ],
          nextCursor: null,
        }),
      },
      { currentUserId: requester },
    );
    await screen.findAllByRole("heading", { name: /purchasing-order/ });
    expect(screen.getAllByRole("button", { name: "Withdraw" })).toHaveLength(1);
    cleanup();
    mount(
      { "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }) },
      { currentUserId: approver },
    );
    await screen.findByRole("heading", { name: /purchasing-order/ });
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  });

  it("takes the signed-in person from the provider when the panel is not given one", async () => {
    const fake = fakeClient({
      "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }),
    });
    render(
      <Wrapper client={fake.client} currentUserId={approver}>
        <ApprovalPanel subject={subject} />
      </Wrapper>,
    );
    await screen.findByRole("heading", { name: /purchasing-order/ });
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  });

  it("shows the names a personName reader gives, reading each person once", async () => {
    const names: Record<string, string> = { [requester]: "Rita Requester", [approver]: "Adam Approver" };
    const read = vi.fn((id: string) => Promise.resolve(names[id] ?? "?"));
    const fake = fakeClient({
      "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }),
    });
    render(
      <Wrapper client={fake.client} personName={read}>
        <ApprovalPanel subject={subject} />
      </Wrapper>,
    );
    expect(await screen.findByText("Rita Requester")).toBeTruthy();
    expect((await screen.findAllByText("Adam Approver")).length).toBeGreaterThan(1);
    expect(read.mock.calls.filter(([id]) => id === approver)).toHaveLength(1);
  });

  it("reads a name once and keeps it through a StrictMode double mount", async () => {
    const signals: AbortSignal[] = [];
    const read = vi.fn((_id: string, given: AbortSignal) => {
      signals.push(given);
      return Promise.resolve("Rita Requester");
    });
    const fake = fakeClient({
      "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }),
    });
    render(
      <StrictMode>
        <Wrapper client={fake.client} personName={read}>
          <ApprovalPanel subject={subject} />
        </Wrapper>
      </StrictMode>,
    );
    expect((await screen.findAllByText("Rita Requester")).length).toBeGreaterThan(0);
    expect(signals.every((signal) => !signal.aborted)).toBe(true);
  });

  it("withdraws after the question, reads the list again and tells the page", async () => {
    const onChanged = vi.fn();
    let withdrawn = false;
    const { calls } = mount(
      {
        "GET /api/v1/approvals/requests": () => ({
          items: [request(withdrawn ? { state: "withdrawn" } : {})],
          nextCursor: null,
        }),
        "POST /api/v1/approvals/requests/{requestId}/actions/withdraw": () => {
          withdrawn = true;
          return undefined;
        },
      },
      { currentUserId: requester, onChanged },
    );
    fireEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Laptops for the team/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Withdraw" }));
    await waitFor(() => {
      expect(onChanged).toHaveBeenCalledTimes(1);
    });
    const post = calls.find((call) => call.method === "POST");
    expect(post?.options).toMatchObject({
      path: { requestId: "11111111-1111-4111-8111-111111111111" },
    });
    expect((post?.options?.headers as Record<string, string> | undefined)?.["Idempotency-Key"]).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(await screen.findByText("Withdrawn")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
  });

  it.each([
    ["Approvals.Requests.NotPending", 409, "The request is no longer pending", 2],
    ["Eolent.Forbidden", 403, "You may not withdraw this request", 1],
  ])("shows the problem %s when the withdrawal is refused", async (code, status, title, reads) => {
    const onChanged = vi.fn();
    const { calls } = mount(
      {
        "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }),
        "POST /api/v1/approvals/requests/{requestId}/actions/withdraw": () => {
          throw problem(status, code, title);
        },
      },
      { onChanged },
    );
    fireEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Withdraw" }));
    expect(await within(dialog).findByText(title)).toBeTruthy();
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET")).toHaveLength(reads);
    });
    expect(onChanged).not.toHaveBeenCalled();
    // Leaving the dialog and opening it again starts without the old problem.
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByText(title)).toBeNull();
    });
  });

  it("loads the older requests with the cursor", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/requests": (options) =>
        (options?.query as { cursor?: string } | undefined)?.cursor === "next"
          ? {
              items: [request({ id: "33333333-3333-4333-8333-333333333333", flow: "purchasing-old" })],
              nextCursor: null,
            }
          : { items: [request()], nextCursor: "next" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Older approvals" }));
    expect(await screen.findByRole("heading", { name: /purchasing-old/ })).toBeTruthy();
    expect(calls).toHaveLength(2);
  });

  it("shows the problem when the requests cannot be read", async () => {
    mount({
      "GET /api/v1/approvals/requests": () => {
        throw problem(403, "Eolent.Forbidden", "You may not do this");
      },
    });
    expect(await screen.findByText("You may not do this")).toBeTruthy();
  });

  it("is in Czech when the culture is Czech", async () => {
    const fake = fakeClient({
      "GET /api/v1/approvals/requests": () => ({ items: [request()], nextCursor: null }),
    });
    render(
      <Wrapper client={fake.client} culture="cs">
        <ApprovalPanel subject={subject} />
      </Wrapper>,
    );
    expect(await screen.findByText("Čeká")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Stáhnout" })).toBeTruthy();
  });
});
