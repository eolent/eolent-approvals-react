// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DelegationsPage, delegationState, parseFlows } from "./index.ts";
import { Wrapper, fakeClient, problem, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
stubDialogs();

const me = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const colleague = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const delegation = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "d1",
  delegatorId: me,
  delegateId: colleague,
  from: "2000-01-01",
  to: "2999-12-31",
  flows: null,
  createdAt: "2026-12-01T09:00:00Z",
  ...overrides,
});

function mount(
  answers: Parameters<typeof fakeClient>[0],
  permissions: readonly string[] = [],
): ReturnType<typeof fakeClient> {
  const fake = fakeClient(answers);
  render(
    <Wrapper client={fake.client} permissions={permissions}>
      <DelegationsPage />
    </Wrapper>,
  );
  return fake;
}

describe("delegation helpers", () => {
  it("tell where a delegation stands on a day, both ends included", () => {
    const range = { from: "2026-12-10", to: "2026-12-12" };
    expect(delegationState(range, "2026-12-09")).toBe("upcoming");
    expect(delegationState(range, "2026-12-10")).toBe("active");
    expect(delegationState(range, "2026-12-12")).toBe("active");
    expect(delegationState(range, "2026-12-13")).toBe("ended");
  });

  it("read the flow names of a text field", () => {
    expect(parseFlows("")).toBeNull();
    expect(parseFlows(" , \n")).toBeNull();
    expect(parseFlows("purchasing-order, leave-request,\npurchasing-order")).toEqual([
      "purchasing-order",
      "leave-request",
    ]);
  });
});

describe("the delegations page", () => {
  it("lists the delegations with their flows and state", async () => {
    mount({
      "GET /api/v1/approvals/delegations": () => ({
        items: [
          delegation(),
          delegation({ id: "d2", flows: ["purchasing-order"], from: "2000-01-01", to: "2000-02-01" }),
          delegation({ id: "d3", from: "2998-01-01" }),
        ],
      }),
    });
    expect((await screen.findAllByText("Every flow")).length).toBe(2);
    expect(screen.getByText("purchasing-order")).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("Ended")).toBeTruthy();
    expect(screen.getByText("Upcoming")).toBeTruthy();
  });

  it("says so when there are none, and shows the problem when they cannot be read", async () => {
    mount({ "GET /api/v1/approvals/delegations": () => ({ items: [] }) });
    expect(await screen.findByText("There are no delegations.")).toBeTruthy();
    cleanup();
    mount({
      "GET /api/v1/approvals/delegations": () => {
        throw problem(403, "Eolent.Forbidden", "You may not do this");
      },
    });
    expect(await screen.findByText("You may not do this")).toBeTruthy();
  });

  it("creates a delegation for the flows named, and reads the list again", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/delegations": () => ({ items: [] }),
      "POST /api/v1/approvals/delegations": () => delegation(),
    });
    fireEvent.click(await screen.findByRole("button", { name: "New delegation" }));
    const dialog = await screen.findByRole("dialog");
    // The delegator is the caller: the field is only for people who manage the delegations of others.
    expect(within(dialog).queryByLabelText("Delegator (person id)")).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/Delegate \(person id\)/), {
      target: { value: colleague },
    });
    fireEvent.change(within(dialog).getByLabelText(/^From/), { target: { value: "2026-12-14" } });
    fireEvent.change(within(dialog).getByLabelText(/^To/), { target: { value: "2026-12-18" } });
    fireEvent.change(within(dialog).getByLabelText(/^Flows/), {
      target: { value: "purchasing-order, leave-request" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET")).toHaveLength(2);
    });
    expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
      body: {
        delegateId: colleague,
        from: "2026-12-14",
        to: "2026-12-18",
        flows: ["purchasing-order", "leave-request"],
        delegatorId: null,
      },
    });
  });

  it("lets a manager name another delegator, and sends every flow as null", async () => {
    const { calls } = mount(
      {
        "GET /api/v1/approvals/delegations": () => ({ items: [] }),
        "POST /api/v1/approvals/delegations": () => delegation(),
      },
      ["Approvals.Delegations.Manage"],
    );
    fireEvent.click(await screen.findByRole("button", { name: "New delegation" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Delegator \(person id\)/), { target: { value: me } });
    fireEvent.change(within(dialog).getByLabelText(/Delegate \(person id\)/), {
      target: { value: colleague },
    });
    fireEvent.change(within(dialog).getByLabelText(/^To/), { target: { value: "2999-01-01" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
    expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
      body: { delegatorId: me, flows: null },
    });
  });

  it("does not send a delegation that is incomplete or ends before it starts", async () => {
    const { calls } = mount({ "GET /api/v1/approvals/delegations": () => ({ items: [] }) });
    fireEvent.click(await screen.findByRole("button", { name: "New delegation" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(within(dialog).getAllByRole("alert").length).toBeGreaterThan(0);
    });
    fireEvent.change(within(dialog).getByLabelText(/Delegate \(person id\)/), {
      target: { value: colleague },
    });
    fireEvent.change(within(dialog).getByLabelText(/^From/), { target: { value: "2026-12-18" } });
    fireEvent.change(within(dialog).getByLabelText(/^To/), { target: { value: "2026-12-14" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("The end date cannot be before the start date.")).toBeTruthy();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("shows the problem of the backend when it refuses a delegation", async () => {
    mount({
      "GET /api/v1/approvals/delegations": () => ({ items: [] }),
      "POST /api/v1/approvals/delegations": () => {
        throw problem(422, "Approvals.Delegations.InvalidDelegate", "The delegate cannot be you");
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "New delegation" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Delegate \(person id\)/), {
      target: { value: colleague },
    });
    fireEvent.change(within(dialog).getByLabelText(/^To/), { target: { value: "2999-01-01" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("The delegate cannot be you")).toBeTruthy();
  });

  it("removes a delegation after the question and reads the list again", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/delegations": () => ({ items: [delegation()] }),
      "DELETE /api/v1/approvals/delegations/{delegationId}": () => undefined,
    });
    fireEvent.click(await screen.findByRole("button", { name: "Remove the delegation to bbbbbbbb" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET")).toHaveLength(2);
    });
    expect(calls.find((call) => call.method === "DELETE")?.options).toMatchObject({
      path: { delegationId: "d1" },
    });
  });

  it("shows the problem when a removal is refused and keeps the delegation", async () => {
    const { calls } = mount({
      "GET /api/v1/approvals/delegations": () => ({ items: [delegation()] }),
      "DELETE /api/v1/approvals/delegations/{delegationId}": () => {
        throw problem(404, "Eolent.NotFound", "Not found");
      },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Remove the delegation to bbbbbbbb" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(await within(dialog).findByText("Not found")).toBeTruthy();
    expect(calls.filter((call) => call.method === "GET")).toHaveLength(1);
  });
});
