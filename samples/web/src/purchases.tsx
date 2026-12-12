import { useCallback, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import type { ModuleRegistration } from "@eolent/core";
import { ApprovalPanel } from "@eolent/approvals";
import { ProblemAlert, useRouteParams, useT } from "@eolent/shell";
import { RecordLink } from "@eolent/shell";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Spinner } from "@eolent/ui";
import { ApiError } from "@eolent/api-client";
import type { Problem } from "@eolent/api-client";
import { usePerson } from "./session.ts";

// The application's own part, the way a module that asks Approvals for decisions has it: a list of purchase requests with a form that submits one (the sample's `POST /demo/purchase-requests`),
// and a page of one request with the ApprovalPanel of the kit. The sample keeps the requests in memory, so the host reads them from the sample's own endpoint.

interface Purchase {
  readonly id: string;
  readonly title: string;
  readonly amount: number;
  readonly status: string;
}

const unexpected: Problem = {
  type: "urn:eolent:error:Eolent.Unexpected",
  title: "",
  status: 0,
  code: "Eolent.Unexpected",
  traceId: "",
};

function problemOf(error: unknown): Problem {
  return error instanceof ApiError ? error.problem : unexpected;
}

async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    const problem = (await response.json().catch(() => unexpected)) as Problem;
    throw new ApiError(problem);
  }
  return (await response.json()) as T;
}

const variants = { approved: "success", rejected: "destructive" } as const;

function StatusBadge(props: { readonly status: string }): ReactNode {
  const variant =
    props.status === "approved" || props.status === "rejected" ? variants[props.status] : "secondary";
  return <Badge variant={variant}>{props.status}</Badge>;
}

function PurchaseList(): ReactNode {
  const t = useT();
  const person = usePerson();
  const [items, setItems] = useState<readonly Purchase[] | undefined>();
  const [problem, setProblem] = useState<Problem | undefined>();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    call<Purchase[]>(person.token, "GET", "/demo/purchase-requests").then(setItems, (error: unknown) => {
      setProblem(problemOf(error));
    });
  }, [person.token]);
  useEffect(load, [load]);

  function submit(): void {
    setBusy(true);
    setProblem(undefined);
    call<Purchase>(person.token, "POST", "/demo/purchase-requests", { title, amount: Number(amount) }).then(
      () => {
        setTitle("");
        setAmount("");
        setBusy(false);
        load();
      },
      (error: unknown) => {
        setProblem(problemOf(error));
        setBusy(false);
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("purchases.new")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="purchase-title">{t("purchases.title")}</Label>
            <Input
              id="purchase-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="purchase-amount">{t("purchases.amount")}</Label>
            <Input
              id="purchase-amount"
              type="number"
              min="1"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
              }}
            />
          </div>
          <Button disabled={busy || title.trim() === "" || Number(amount) <= 0} onClick={submit}>
            {t("purchases.submit")}
          </Button>
        </CardContent>
      </Card>
      {problem === undefined ? null : <ProblemAlert problem={problem} />}
      <Card>
        <CardHeader>
          <CardTitle>{t("purchases.list")}</CardTitle>
        </CardHeader>
        <CardContent>
          {items === undefined ? (
            <Spinner label={t("purchases.loading")} />
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <RecordLink base="/purchase-requests" id={item.id}>
                    {item.title}
                  </RecordLink>
                  <span>{item.amount} EUR</span>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PurchasePage(): ReactNode {
  const t = useT();
  const person = usePerson();
  const { id } = useRouteParams();
  const [item, setItem] = useState<Purchase | undefined>();
  const [problem, setProblem] = useState<Problem | undefined>();
  const load = useCallback(() => {
    call<Purchase[]>(person.token, "GET", "/demo/purchase-requests").then(
      (items) => {
        setItem(items.find((candidate) => candidate.id === id));
      },
      (error: unknown) => {
        setProblem(problemOf(error));
      },
    );
  }, [person.token, id]);
  useEffect(load, [load]);

  if (id === undefined) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      {problem === undefined ? null : <ProblemAlert problem={problem} />}
      <Card>
        <CardHeader>
          <CardTitle>{item?.title ?? t("purchases.loading")}</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          {item === undefined ? null : (
            <>
              <span>{item.amount} EUR</span>
              <StatusBadge status={item.status} />
            </>
          )}
        </CardContent>
      </Card>
      {/* The panel of the kit: the host gives the record and the signed-in person's id (the panel offers Withdraw to the requester only). The status of the purchase follows an event, so it is read again after a change. */}
      <ApprovalPanel
        subject={{ module: "purchasing", entityType: "PurchaseRequest", entityId: id }}
        currentUserId={person.id}
        onChanged={load}
      />
    </div>
  );
}

export const purchasesMessages: Record<string, Record<string, string>> = {
  en: {
    "purchases.menu": "Purchase requests",
    "purchases.new": "New purchase request",
    "purchases.title": "What",
    "purchases.amount": "Amount (EUR)",
    "purchases.submit": "Submit for approval",
    "purchases.list": "Purchase requests",
    "purchases.loading": "Loading…",
  },
  cs: {
    "purchases.menu": "Žádosti o nákup",
    "purchases.new": "Nová žádost o nákup",
    "purchases.title": "Co",
    "purchases.amount": "Částka (EUR)",
    "purchases.submit": "Odeslat ke schválení",
    "purchases.list": "Žádosti o nákup",
    "purchases.loading": "Načítá se…",
  },
};

export function purchasesModule(): ModuleRegistration<ComponentType> {
  return {
    name: "Purchases",
    routes: [
      { id: "purchases.list", path: "/purchase-requests", component: PurchaseList },
      { id: "purchases.record", path: "/purchase-requests/:id", component: PurchasePage },
    ],
    menu: [{ id: "purchases.menu", label: "purchases.menu", route: "purchases.list", order: 1 }],
  };
}
