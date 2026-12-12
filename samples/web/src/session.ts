import { createContext, use } from "react";

/** Who is signed in, as the host knows it: the sample's token, the person's id (the `sub` of the token) and the name picked on the sign-in page. */
export interface Person {
  readonly name: string;
  readonly id: string;
  readonly token: string;
}

export const PersonContext = createContext<Person | undefined>(undefined);

export function usePerson(): Person {
  const person = use(PersonContext);
  if (person === undefined) {
    throw new Error("A page of the host is rendered without a signed-in person.");
  }
  return person;
}

/** The `sub` claim of a token: the id the backend knows the person by. The backend, not this page, decides what the token may do. */
export function subjectOf(token: string): string {
  const payload = token.split(".")[1] ?? "";
  const claims = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string };
  return claims.sub ?? "";
}
