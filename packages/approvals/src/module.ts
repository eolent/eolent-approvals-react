import type { ComponentType } from "react";
import type { ModuleRegistration } from "@eolent/core";
import { MyApprovalsPage } from "./inbox.tsx";

/**
 * The frontend module of Approvals: a route and a menu entry per screen, with the permissions of the backend manifest (`Approvals.*`). Register it with `registry.register(approvalsModule())`, give the
 * shell an `ApprovalsClientProvider`, and register `approvalsMessages` in the message catalog.
 *
 * My approvals needs no permission: deciding is not a permission, and the inbox returns only the signed-in person's own steps (PRD section 6).
 */
export function approvalsModule(): ModuleRegistration<ComponentType> {
  return {
    name: "Approvals",
    routes: [{ id: "approvals.inbox", path: "/approvals", component: MyApprovalsPage }],
    menu: [{ id: "approvals.menu.inbox", label: "approvals.menu.inbox", route: "approvals.inbox", order: 5 }],
  };
}
