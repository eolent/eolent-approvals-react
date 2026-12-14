// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MyApprovalsPage, approvalsModule, safeHref } from "./index.ts";
import { Wrapper, fakeClient, problem, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
stubDialogs();

const item = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  requestId: "11111111-1111-4111-8111-111111111111",
  flow: "purchase-order",
  subject: {
    module: "purchasing",
    entityType: "purchase-request",
    entityId: "42",
    title: "Laptops for the team",
    link: "/purchase-requests/42",
  },
  requestedBy: "22222222-2222-4222-8222-222222222222",
  stepIndex: 1,
  stepName: "Budget owner",
  dueAt: "2020-01-02T10:00:00Z",
  onBehalfOf: null,
  createdAt: "2020-01-01T09:00:00Z",
  ...overrides,
});

function mount(answers: Parameters<typeof fakeClient>[0]): ReturnType<typeof fakeClient> {
  const fake = fakeClient(answers);
  render(
    <Wrapper client={fake.client}>
      <MyApprovalsPage />
    </Wrapper>,
  );
  return fake;
}

describe("My approvals", () => {
  it("lists the steps that wait for the person, with the link, the delegation and the deadline", async () => {
    mount({
      "GET /api/v1/approvals/inbox": () => ({
        items: [
          item(),
          item({
            requestId: "33333333-3333-4333-8333-333333333333",
            stepIndex: 0,
            stepName: "Manager",
            dueAt: null,
            onBehalfOf: "44444444-4444-4444-8444-444444444444",
            subject: { module: "hr", entityType: "leave", entityId: "7", title: "Leave in July", link: null },
          }),
        ],
      }),
    });
    expect(await screen.findByRole("link", { name: "Laptops for the team" })).toHaveProperty(
      "href",
      expect.stringContaining("/purchase-requests/42"),
    );
    expect(screen.getByText("2 requests wait for your decision")).toBeTruthy();
    expect(screen.getByText("Overdue")).toBeTruthy();
    expect(screen.getByText("For 44444444")).toBeTruthy();
    expect(screen.getByText("Leave in July").closest("a")).toBeNull();
  });

  it("says so when nothing waits", async () => {
    mount({ "GET /api/v1/approvals/inbox": () => ({ items: [] }) });
    expect(await screen.findByText("Nothing is waiting for your decision.")).toBeTruthy();
  });

  it("shows the problem of the backend when the inbox cannot be read", async () => {
    mount({
      "GET /api/v1/approvals/inbox": () => {
        throw problem(403, "Eolent.Forbidden", "You may not do this");
      },
    });
    expect(await screen.findByText("You may not do this")).toBeTruthy();
  });

  it("approves a step with the step index and no comment", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/inbox": () => ({ items: [item()] }),
      "POST /api/v1/approvals/requests/{requestId}/actions/decide": () => ({}),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Decide: Laptops for the team" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
    });
    const post = calls.find((call) => call.method === "POST");
    expect(post?.options).toMatchObject({
      path: { requestId: "11111111-1111-4111-8111-111111111111" },
      body: { step: 1, outcome: "approve", comment: null },
    });
    // The decision carries an idempotency key, so a repeat of the click is one decision.
    expect((post?.options?.headers as Record<string, string> | undefined)?.["Idempotency-Key"]).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    // The list is read again after the decision.
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET")).toHaveLength(2);
    });
  });

  it("does not reject without a comment, and rejects with one", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/inbox": () => ({ items: [item()] }),
      "POST /api/v1/approvals/requests/{requestId}/actions/decide": () => ({}),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Decide: Laptops for the team" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(await within(dialog).findByText("Say why you reject: a comment is required.")).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
    fireEvent.change(within(dialog).getByLabelText("Comment"), { target: { value: "  Too expensive  " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    await waitFor(() => {
      expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
        body: { step: 1, outcome: "reject", comment: "Too expensive" },
      });
    });
  });

  it.each([
    ["Approvals.Requests.OwnRequest", 403, "You cannot decide your own request"],
    ["Approvals.AgentsCannotDecide", 403, "An agent cannot decide"],
    ["Approvals.Requests.StepChanged", 409, "The step has changed"],
    ["Approvals.Requests.AlreadyDecided", 409, "You have already decided this step"],
    ["Approvals.Requests.NotPending", 409, "The request is no longer pending"],
  ])("shows the title of %s and keeps the dialog open", async (code, status, title) => {
    const { calls } = mount({
      "GET /api/v1/approvals/inbox": () => ({ items: [item()] }),
      "POST /api/v1/approvals/requests/{requestId}/actions/decide": () => {
        throw problem(status, code, title);
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Decide: Laptops for the team" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(await within(dialog).findByText(title)).toBeTruthy();
    expect(screen.getByRole("dialog").hasAttribute("open")).toBe(true);
    // A screen that is out of date reads the list again; a plain refusal does not.
    const stale = status === 409;
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET")).toHaveLength(stale ? 2 : 1);
    });
  });

  it("is in Czech when the culture is Czech", async () => {
    const fake = fakeClient({ "GET /api/v1/approvals/inbox": () => ({ items: [] }) });
    render(
      <Wrapper client={fake.client} culture="cs">
        <MyApprovalsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Nic nečeká na vaše rozhodnutí.")).toBeTruthy();
  });
});

describe("links of the owning module", () => {
  it("are shown for a path of the application and for http(s), and for nothing else", () => {
    expect(safeHref("/purchase-requests/42")).toBe("/purchase-requests/42");
    expect(safeHref("https://app.example.com/x")).toBe("https://app.example.com/x");
    expect(safeHref("//evil.example/x")).toBeUndefined();
    expect(safeHref("javascript:alert(1)")).toBeUndefined();
    expect(safeHref(null)).toBeUndefined();
  });
});

describe("the module", () => {
  it("has the inbox and the delegations without a permission, and the flows with the one of the backend", () => {
    const module = approvalsModule();
    expect(module.routes?.map((route) => route.path)).toEqual([
      "/approvals",
      "/approvals/delegations",
      "/approvals/flows",
    ]);
    expect(module.routes?.map((route) => (route as { permission?: string }).permission)).toEqual([
      undefined,
      undefined,
      "Approvals.Flows.Read",
    ]);
    expect(module.menu?.map((entry) => entry.label)).toEqual([
      "approvals.menu.inbox",
      "approvals.menu.delegations",
      "approvals.menu.flows",
    ]);
  });
});
