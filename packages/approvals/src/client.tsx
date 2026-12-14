import { createContext, use, useCallback, useMemo } from "react";
import type { ReactNode } from "react";
import { useNamesById } from "@eolent/shell/data";
import type { ApprovalsClient } from "./api.ts";
import { shortId } from "./format.ts";

/** Reads the display name of a person by id (a directory of the host: the identity module's users, a company directory). The Approvals API names people by id only. */
export type PersonNameReader = (id: string, signal: AbortSignal) => Promise<string>;

interface Wiring {
  readonly client: ApprovalsClient;
  readonly personName: PersonNameReader | undefined;
  readonly currentUserId: string | undefined;
}

const ClientContext = createContext<Wiring | undefined>(undefined);

/** Thrown when a screen of the module is used without its client: a wiring mistake, never "no data". */
export class MissingClientError extends Error {
  constructor() {
    super("The Approvals screens need an ApprovalsClientProvider above them.");
    this.name = "MissingClientError";
  }
}

/**
 * Gives the screens of the module the client of the backend (`createApprovalsClient`), and optionally what only the host knows:
 * `personName` reads the display name of a person by id (without it people are shown by a short id), and `currentUserId` is the id of the signed-in person in the Approvals module's terms
 * (the `requestedBy` of their requests), which decides who sees Withdraw. `personName` should be stable (made once, outside render); each id is read once for the whole provider, with a signal that is never aborted.
 */
export function ApprovalsClientProvider(props: {
  readonly client: ApprovalsClient;
  readonly personName?: PersonNameReader | undefined;
  readonly currentUserId?: string | undefined;
  readonly children?: ReactNode;
}): ReactNode {
  const { client, personName, currentUserId } = props;
  // One read per id for every screen, not one per place the id appears. The read belongs to the provider, not to the screen that asked first, so it gets a signal of its own that is never aborted:
  // aborting it when the provider unmounts would also abort it on the mount, unmount, mount of React's StrictMode and no name would load in development. A failed read stays failed (the short id is
  // shown) instead of asking the host's directory again on every mount.
  const lifetime = useMemo(() => new AbortController(), [personName]);
  const value = useMemo<Wiring>(() => {
    const known = new Map<string, Promise<string>>();
    const cached: PersonNameReader | undefined =
      personName === undefined
        ? undefined
        : (id) => {
            let pending = known.get(id);
            if (pending === undefined) {
              pending = personName(id, lifetime.signal);
              known.set(id, pending);
            }
            return pending;
          };
    return { client, personName: cached, currentUserId };
  }, [client, personName, currentUserId, lifetime]);
  return <ClientContext value={value}>{props.children}</ClientContext>;
}

function useWiring(): Wiring {
  const wiring = use(ClientContext);
  if (wiring === undefined) {
    throw new MissingClientError();
  }
  return wiring;
}

/** The client of the nearest provider. */
export function useClient(): ApprovalsClient {
  return useWiring().client;
}

/** The id of the signed-in person the host gave the provider, if any. */
export function useCurrentUserId(): string | undefined {
  return useWiring().currentUserId;
}

/** How a person is written: the name when the host's `personName` reader answered, the short id otherwise (`named` tells which, so a name that equals the short id is still a name). */
export function usePersonLabel(id: string): { readonly label: string; readonly named: boolean } {
  const { personName } = useWiring();
  const read = useCallback<PersonNameReader>(
    (who, signal) => (personName === undefined ? Promise.resolve(shortId(who)) : personName(who, signal)),
    [personName],
  );
  const name = useNamesById([id], read);
  if (personName === undefined) {
    return { label: shortId(id), named: false };
  }
  // `useNamesById` answers the id itself until the name arrived and when it could not be read.
  const found = name(id);
  return found === id ? { label: shortId(id), named: false } : { label: found, named: true };
}
