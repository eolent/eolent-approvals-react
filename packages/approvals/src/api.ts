import { createClientFor } from "@eolent/api-client";
import type { ClientOf, ClientOptions } from "@eolent/api-client";
import type { FilterableProperties } from "./generated/filterable.ts";
import type { SortableProperties } from "./generated/sortable.ts";
import type { components, operations, paths } from "./generated/schema.ts";

/** The client of a backend with the Approvals module: typed from `openapi/approvals.v1.json`, the golden description of eolent-approvals-dotnet at the same version (the file holds Parties too, which the screens do not call). */
export type ApprovalsClient = ClientOf<paths, FilterableProperties, SortableProperties>;

/** Creates the client of a backend with the Approvals module; the options are those of `createClient` of `@eolent/api-client`. */
export function createApprovalsClient(options: ClientOptions): ApprovalsClient {
  return createClientFor<paths, FilterableProperties, SortableProperties>(options);
}

export type {
  components as ApprovalsComponents,
  FilterableProperties as ApprovalsFilterableProperties,
  SortableProperties as ApprovalsSortableProperties,
  operations as ApprovalsOperations,
  paths as ApprovalsPaths,
};
