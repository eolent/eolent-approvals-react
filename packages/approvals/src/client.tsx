import { createContext, use } from "react";
import type { ReactNode } from "react";
import type { ApprovalsClient } from "./api.ts";

const ClientContext = createContext<ApprovalsClient | undefined>(undefined);

/** Thrown when a screen of the module is used without its client: a wiring mistake, never "no data". */
export class MissingClientError extends Error {
  constructor() {
    super("The Approvals screens need an ApprovalsClientProvider above them.");
    this.name = "MissingClientError";
  }
}

/** Gives the screens of the module the client of the backend (`createApprovalsClient`). */
export function ApprovalsClientProvider(props: {
  readonly client: ApprovalsClient;
  readonly children?: ReactNode;
}): ReactNode {
  return <ClientContext value={props.client}>{props.children}</ClientContext>;
}

/** The client of the nearest provider. */
export function useClient(): ApprovalsClient {
  const client = use(ClientContext);
  if (client === undefined) {
    throw new MissingClientError();
  }
  return client;
}
