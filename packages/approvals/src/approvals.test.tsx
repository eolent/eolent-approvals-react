// @vitest-environment jsdom
import { cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import {
  ApprovalsClientProvider,
  MissingClientError,
  approvalsMessages,
  approvalsModule,
  createApprovalsClient,
  useClient,
} from "./index.ts";

afterEach(cleanup);

describe("the client", () => {
  it("is given to the screens by the provider, and a screen without one fails loudly", () => {
    const client = createApprovalsClient({ baseUrl: "https://api.example.com" });
    const wrapper = ({ children }: { readonly children: ReactNode }): ReactNode => (
      <ApprovalsClientProvider client={client}>{children}</ApprovalsClientProvider>
    );
    expect(renderHook(() => useClient(), { wrapper }).result.current).toBe(client);
    expect(() => render(<Probe />)).toThrow(MissingClientError);
  });
});

function Probe(): ReactNode {
  useClient();
  return null;
}

describe("the module", () => {
  it("is named Approvals and has texts in English and Czech", () => {
    expect(approvalsModule().name).toBe("Approvals");
    expect(Object.keys(approvalsMessages.cs ?? {})).toEqual(Object.keys(approvalsMessages.en ?? {}));
  });
});
