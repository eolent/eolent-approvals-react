import { useCallback, useEffect, useMemo, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { createClient } from "@eolent/api-client";
import {
  ApprovalsClientProvider,
  approvalsMessages,
  approvalsModule,
  createApprovalsClient,
} from "@eolent/approvals";
import { createModuleRegistry, createStaticAuthSession, loadAccess } from "@eolent/core";
import type { Access, AuthSession } from "@eolent/core";
import { AccessProvider, AuthProvider } from "@eolent/core/react";
import { I18nProvider, Shell, createTranslator, shellMessages } from "@eolent/shell";
import type { NavigateOptions } from "@eolent/shell";
import { createMessageCatalog } from "@eolent/shell/data";
import { Button, Card, CardContent, CardHeader, CardTitle, Spinner } from "@eolent/ui";
import { purchasesMessages, purchasesModule } from "./purchases.tsx";
import { PersonContext, subjectOf } from "./session.ts";
import type { Person } from "./session.ts";

// What an application does to use the module: register its frontend module and its texts once, then give the shell the client.
const registry = createModuleRegistry<ComponentType>();
registry.register(purchasesModule());
registry.register(approvalsModule());
const catalog = createMessageCatalog();
catalog.register("purchases", purchasesMessages);
catalog.register("approvals", approvalsMessages);

const tokenKey = "approvals-sample.session";

function usePath(): [string, string, (path: string, options?: NavigateOptions) => void] {
  const [path, setPath] = useState(window.location.pathname);
  const [search, setSearch] = useState(window.location.search);
  useEffect(() => {
    const onPop = (): void => {
      setPath(window.location.pathname);
      setSearch(window.location.search);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  const navigate = useCallback((next: string, options?: NavigateOptions) => {
    if (options?.replace === true) {
      window.history.replaceState(null, "", next);
    } else {
      window.history.pushState(null, "", next);
    }
    setPath(window.location.pathname);
    setSearch(window.location.search);
  }, []);
  return [path, search, navigate];
}

/** The sign-in of the sample: the backend's development endpoint hands out the tokens of its people; one click picks one. */
function SignIn(props: { readonly onPick: (name: string, token: string) => void }): ReactNode {
  const [tokens, setTokens] = useState<Record<string, string> | undefined>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/demo/tokens", { signal: controller.signal })
      .then((response) => response.json() as Promise<Record<string, string>>)
      .then(setTokens, () => {
        // A fetch that the cleanup aborted (React's development double mount) is not a failure.
        if (!controller.signal.aborted) {
          setFailed(true);
        }
      });
    return () => {
      controller.abort();
    };
  }, []);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 p-8">
      <Card>
        <CardHeader>
          <CardTitle>Approvals sample</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Sign in as one of the people of the purchase-request sample.
          </p>
          {failed ? <p role="alert">The sample backend does not answer at /demo/tokens.</p> : null}
          {tokens === undefined ? (
            failed ? null : (
              <Spinner label="Loading…" />
            )
          ) : (
            <div className="flex flex-wrap gap-2">
              {Object.entries(tokens).map(([name, token]) => (
                <Button
                  key={name}
                  variant="secondary"
                  onClick={() => {
                    props.onPick(name, token);
                  }}
                >
                  {name}
                </Button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface Ready {
  readonly person: Person;
  readonly access: Access;
  readonly session: AuthSession;
  readonly client: ReturnType<typeof createApprovalsClient>;
}

export function App(): ReactNode {
  const [culture, setCulture] = useState("en");
  const [ready, setReady] = useState<Ready | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [path, search, navigate] = usePath();

  const translator = useMemo(
    () =>
      createTranslator({
        culture,
        messages: {},
        fallback: { ...shellMessages, ...catalog.forCulture(culture) },
      }),
    [culture],
  );

  const signIn = useCallback(async (name: string, token: string): Promise<void> => {
    try {
      const person: Person = { name, id: subjectOf(token), token };
      if (person.id === "") {
        throw new Error("The token has no subject.");
      }
      const session = createStaticAuthSession(token, { subject: person.id, name });
      // The same options for every client of the application: the origin of this page (the dev server proxies to the sample) and the person's token.
      const options = { baseUrl: window.location.origin, getToken: () => session.getToken() };
      const access = await loadAccess(() => createClient(options).get("/api/v1/me/access", {}));
      window.sessionStorage.setItem(tokenKey, JSON.stringify({ name, token }));
      setReady({ person, access, session, client: createApprovalsClient(options) });
      setError(undefined);
    } catch (failure) {
      window.sessionStorage.removeItem(tokenKey);
      setError(failure instanceof Error ? failure.message : "Sign-in failed.");
    }
  }, []);

  // A reload keeps the person (the sample's token lives as long as the tab; a real application signs in with an identity provider).
  useEffect(() => {
    const saved = window.sessionStorage.getItem(tokenKey);
    if (saved !== null) {
      try {
        const { name, token } = JSON.parse(saved) as { name: string; token: string };
        void signIn(name, token);
      } catch {
        // A value of an older format: the picker asks again.
        window.sessionStorage.removeItem(tokenKey);
      }
    }
  }, [signIn]);

  useEffect(() => {
    if (ready !== undefined && (path === "/" || path === "")) {
      navigate("/approvals", { replace: true });
    }
  }, [ready, path, navigate]);

  const preferences = (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        setCulture(culture === "en" ? "cs" : "en");
      }}
    >
      {culture === "en" ? "Česky" : "English"}
    </Button>
  );

  return (
    <I18nProvider translator={translator}>
      {ready === undefined ? (
        <>
          <SignIn
            onPick={(name, token) => {
              void signIn(name, token);
            }}
          />
          {error === undefined ? null : (
            <p role="alert" className="text-center">
              {error}
            </p>
          )}
        </>
      ) : (
        <PersonContext value={ready.person}>
          <AuthProvider session={ready.session}>
            <AccessProvider access={ready.access}>
              <ApprovalsClientProvider client={ready.client}>
                <Shell
                  registry={registry}
                  access={ready.access}
                  path={path}
                  search={search}
                  onNavigate={navigate}
                  title="Approvals sample"
                  actions={preferences}
                  user={ready.session.getUser()}
                  onSignOut={() => {
                    window.sessionStorage.removeItem(tokenKey);
                    setReady(undefined);
                  }}
                />
              </ApprovalsClientProvider>
            </AccessProvider>
          </AuthProvider>
        </PersonContext>
      )}
    </I18nProvider>
  );
}
