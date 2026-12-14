// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FlowsPage } from "./index.ts";
import { Wrapper, fakeClient, problem } from "./test-support.tsx";

afterEach(cleanup);

const flow = {
  name: "purchasing-order",
  version: 3,
  steps: [
    {
      name: "Manager",
      rule: "any",
      roles: ["Manager"],
      namedUserSettings: [],
      deadlineWorkingDays: 2,
      calendar: "workingDays:CZ",
      hasSkipCondition: true,
      hasEscalation: false,
    },
    {
      name: "Budget owner",
      rule: "all",
      roles: [],
      namedUserSettings: ["Purchasing.BudgetOwners"],
      deadlineWorkingDays: null,
      calendar: "workingDays",
      hasSkipCondition: false,
      hasEscalation: true,
    },
  ],
};

function mount(answers: Parameters<typeof fakeClient>[0], culture = "en"): void {
  const fake = fakeClient(answers);
  render(
    <Wrapper client={fake.client} culture={culture}>
      <FlowsPage />
    </Wrapper>,
  );
}

describe("the flows page", () => {
  it("shows each flow read only, with its steps, approvers, deadline and options", async () => {
    mount({ "GET /api/v1/approvals/flows": () => ({ items: [flow] }) });
    expect(await screen.findByRole("heading", { name: /purchasing-order/ })).toBeTruthy();
    const steps = within(screen.getByRole("table", { name: "Steps of purchasing-order" }));
    expect(steps.getByText("Any one approver")).toBeTruthy();
    expect(steps.getByText("Every approver")).toBeTruthy();
    expect(steps.getByText("Manager", { selector: "span" })).toBeTruthy();
    expect(steps.getByText("Purchasing.BudgetOwners")).toBeTruthy();
    expect(steps.getByText("2 working days (Czech public holidays)")).toBeTruthy();
    expect(steps.getByText("None")).toBeTruthy();
    expect(steps.getByText("Can be skipped")).toBeTruthy();
    expect(steps.getByText("Escalates")).toBeTruthy();
    // Read only: nothing to press.
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a calendar a newer backend added as it is", async () => {
    const newer = {
      ...flow,
      steps: [{ ...flow.steps[0], calendar: "workingDays:DE" }],
    };
    mount({ "GET /api/v1/approvals/flows": () => ({ items: [newer] }) });
    expect(await screen.findByText("2 working days (workingDays:DE)")).toBeTruthy();
  });

  it("says so when the application declares no flow", async () => {
    mount({ "GET /api/v1/approvals/flows": () => ({ items: [] }) });
    expect(await screen.findByText("The application declares no approval flow.")).toBeTruthy();
  });

  it("shows the problem when the flows cannot be read", async () => {
    mount({
      "GET /api/v1/approvals/flows": () => {
        throw problem(403, "Eolent.Forbidden", "You may not do this");
      },
    });
    expect(await screen.findByText("You may not do this")).toBeTruthy();
  });

  it("is in Czech when the culture is Czech", async () => {
    mount({ "GET /api/v1/approvals/flows": () => ({ items: [flow] }) }, "cs");
    expect(await screen.findByText("2 pracovní dny (české státní svátky)")).toBeTruthy();
  });
});
