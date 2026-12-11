import type { ComponentType } from "react";
import type { ModuleRegistration } from "@eolent/core";
import { DelegationsPage } from "./delegations.tsx";
import { FlowsPage, readFlows } from "./flows.tsx";
import { MyApprovalsPage } from "./inbox.tsx";

/**
 * The frontend module of Approvals: a route and a menu entry per screen, with the permissions of the backend manifest (`Approvals.*`). Register it with `registry.register(approvalsModule())`, give the
 * shell an `ApprovalsClientProvider`, and register `approvalsMessages` in the message catalog.
 *
 * My approvals and the delegations need no permission: deciding is not a permission, the inbox returns only the signed-in person's own steps, and everyone manages their own delegations (PRD section 6).
 * The flows page needs `Approvals.Flows.Read`.
 */
export function approvalsModule(): ModuleRegistration<ComponentType> {
  return {
    name: "Approvals",
    routes: [
      { id: "approvals.inbox", path: "/approvals", component: MyApprovalsPage },
      { id: "approvals.delegations", path: "/approvals/delegations", component: DelegationsPage },
      { id: "approvals.flows", path: "/approvals/flows", component: FlowsPage, permission: readFlows },
    ],
    menu: [
      { id: "approvals.menu.inbox", label: "approvals.menu.inbox", route: "approvals.inbox", order: 5 },
      {
        id: "approvals.menu.delegations",
        label: "approvals.menu.delegations",
        route: "approvals.delegations",
        order: 52,
        group: "settings",
      },
      {
        id: "approvals.menu.flows",
        label: "approvals.menu.flows",
        route: "approvals.flows",
        order: 60,
        group: "administration",
        permission: readFlows,
      },
    ],
  };
}
