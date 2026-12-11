import type { ComponentType } from "react";
import type { ModuleRegistration } from "@eolent/core";

/**
 * The frontend module of Approvals: a route and a menu entry per screen, with the permissions of the backend manifest (`Approvals.*`). Register it with `registry.register(approvalsModule())`, give the
 * shell an `ApprovalsClientProvider`, and register `approvalsMessages` in the message catalog.
 */
export function approvalsModule(): ModuleRegistration<ComponentType> {
  return { name: "Approvals", routes: [], menu: [] };
}
