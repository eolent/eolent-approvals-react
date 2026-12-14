import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ProblemAlert, useT } from "@eolent/shell";
import { useChange, useList } from "@eolent/shell/data";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Detail,
  DetailList,
  EmptyState,
  Inline,
  LoadMore,
  Section,
  Spinner,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from "@eolent/ui";
import type { BadgeProps } from "@eolent/ui";
import { useClient, useCurrentUserId } from "./client.tsx";
import { useDateTime } from "./format.ts";
import { PersonId } from "./inbox.tsx";
import { staleCodes } from "./types.ts";
import type { DecisionResponse, RequestResponse, StepResponse } from "./types.ts";

/** The record a panel is about: the same three values the owning module gave when it submitted the request. */
export interface ApprovalSubject {
  readonly module: string;
  readonly entityType: string;
  readonly entityId: string;
}

const requestStates = ["pending", "approved", "rejected", "withdrawn", "cancelled"] as const;
const stepStates = ["waiting", "current", "approved", "rejected", "skipped", "cancelled"] as const;
const outcomes = ["approve", "reject"] as const;
const rules = ["any", "all"] as const;

const requestVariant: Readonly<Record<string, BadgeProps["variant"]>> = {
  pending: "secondary",
  approved: "success",
  rejected: "destructive",
  withdrawn: "outline",
  cancelled: "outline",
};

const stepVariant: Readonly<Record<string, BadgeProps["variant"]>> = {
  current: "secondary",
  approved: "success",
  rejected: "destructive",
  waiting: "outline",
  skipped: "outline",
  cancelled: "outline",
};

/** The text of a value the backend may extend (a state, a rule): the localized text of a known value, the value itself otherwise (a newer backend). */
function useWord(): (group: string, known: readonly string[], value: string) => string {
  const t = useT();
  return (group, known, value) => (known.includes(value) ? t(`approvals.${group}.${value}`) : value);
}

/**
 * The approvals of one record, for a page of another module (a purchase request, a leave request): the requests of the subject, newest first (`GET /api/v1/approvals/requests` filtered by the subject),
 * each with its state, the steps with their state, approvers and deadline, the decisions with their comments, and a Withdraw button for the requester while the request is pending.
 *
 * `currentUserId` is the id of the signed-in person (the host knows it from its sign-in; the kit's access has none; give it once to `ApprovalsClientProvider` or here): the button is shown to that person only. Without it the button is shown on every
 * pending request and the backend refuses a person who is not the requester, showing the problem. Starting a request is the owning module's job (its own button and permission, through the Approvals
 * contract on the backend), so the panel has no submit button. `onChanged` runs after a request was withdrawn, so the record page can read its own state again.
 */
export function ApprovalPanel(props: {
  readonly subject: ApprovalSubject;
  readonly currentUserId?: string | undefined;
  readonly onChanged?: (() => void) | undefined;
  /** The level of the panel's heading: 2 (the default) or 3 when the record page has sections of its own under its title. */
  readonly level?: 2 | 3;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const providedUserId = useCurrentUserId();
  const currentUserId = props.currentUserId ?? providedUserId;
  const { module, entityType, entityId } = props.subject;
  const list = useList(
    (cursor, signal) =>
      client.get("/api/v1/approvals/requests", {
        filter: { "subject.module": module, "subject.entityType": entityType, "subject.entityId": entityId },
        sort: ["-createdAt"],
        ...(cursor === undefined ? {} : { query: { cursor } }),
        signal,
      }),
    [client, module, entityType, entityId],
  );
  const [withdrawing, setWithdrawing] = useState<RequestResponse | undefined>(undefined);
  const first = list.items.length === 0 && list.loading;
  return (
    <Section title={t("approvals.panel.title")} level={props.level ?? 2}>
      {first ? <Spinner label={t("shell.loading")} /> : null}
      {list.problem === undefined ? null : <ProblemAlert problem={list.problem} onRetry={list.reload} />}
      {!first && list.problem === undefined && list.items.length === 0 ? (
        <EmptyState>{t("approvals.panel.empty")}</EmptyState>
      ) : null}
      {list.items.map((request) => (
        <RequestCard
          key={request.id}
          request={request}
          canWithdraw={
            request.state === "pending" &&
            (currentUserId === undefined || currentUserId === request.requestedBy)
          }
          onWithdraw={() => {
            setWithdrawing(request);
          }}
        />
      ))}
      <LoadMore
        hasMore={list.hasMore}
        loading={list.loading}
        onMore={list.more}
        label={t("approvals.panel.more")}
        loadingLabel={t("shell.loading")}
      />
      <WithdrawDialog
        key={withdrawing?.id ?? "none"}
        request={withdrawing}
        onClose={() => {
          setWithdrawing(undefined);
        }}
        onChanged={() => {
          list.reload();
          props.onChanged?.();
        }}
        onStale={list.reload}
      />
    </Section>
  );
}

function RequestCard(props: {
  readonly request: RequestResponse;
  readonly canWithdraw: boolean;
  readonly onWithdraw: () => void;
}): ReactNode {
  const t = useT();
  const word = useWord();
  const dateTime = useDateTime();
  const { request } = props;
  const stepName = (index: number): string =>
    request.steps.find((step) => step.index === index)?.name ?? String(index + 1);
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3">
          {request.flow}
          <Text as="span" tone="muted" size="sm">
            {" "}
            {t("approvals.panel.version", { version: request.flowVersion })}
          </Text>
        </CardTitle>
        <Inline gap="sm">
          <Badge variant={requestVariant[request.state] ?? "outline"}>
            {word("requestState", requestStates, request.state)}
          </Badge>
          {props.canWithdraw ? (
            <Button variant="outline" size="sm" onClick={props.onWithdraw}>
              {t("approvals.panel.withdraw")}
            </Button>
          ) : null}
        </Inline>
      </CardHeader>
      <CardContent>
        <Stack gap="md">
          <DetailList columns={{ sm: 3 }} size="sm">
            <Detail label={t("approvals.field.requestedAt")}>{dateTime(request.createdAt)}</Detail>
            <Detail label={t("approvals.field.requestedBy")}>
              <PersonId id={request.requestedBy} />
            </Detail>
            {request.decidedAt === null ? null : (
              <Detail label={t("approvals.field.decidedAt")}>{dateTime(request.decidedAt)}</Detail>
            )}
          </DetailList>
          <Steps steps={request.steps} />
          {request.decisions.length === 0 ? null : (
            <Decisions decisions={request.decisions} stepName={stepName} />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function Steps(props: { readonly steps: readonly StepResponse[] }): ReactNode {
  const t = useT();
  const word = useWord();
  const dateTime = useDateTime();
  return (
    <Table aria-label={t("approvals.panel.steps")}>
      <TableHeader>
        <TableRow>
          <TableHead>{t("approvals.field.step")}</TableHead>
          <TableHead>{t("approvals.field.rule")}</TableHead>
          <TableHead>{t("approvals.field.state")}</TableHead>
          <TableHead>{t("approvals.field.approvers")}</TableHead>
          <TableHead>{t("approvals.field.dueAt")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {props.steps.map((step) => (
          <TableRow key={step.index}>
            <TableCell>{step.name}</TableCell>
            <TableCell>{word("rule", rules, step.rule)}</TableCell>
            <TableCell>
              <Badge variant={stepVariant[step.state] ?? "outline"}>
                {word("stepState", stepStates, step.state)}
              </Badge>
            </TableCell>
            <TableCell>
              <Inline gap="sm" wrap>
                {step.assignees.map((id) => (
                  <PersonId key={id} id={id} />
                ))}
              </Inline>
            </TableCell>
            <TableCell nowrap>{dateTime(step.dueAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Decisions(props: {
  readonly decisions: readonly DecisionResponse[];
  readonly stepName: (index: number) => string;
}): ReactNode {
  const t = useT();
  const word = useWord();
  const dateTime = useDateTime();
  return (
    <Table aria-label={t("approvals.panel.decisions")}>
      <TableHeader>
        <TableRow>
          <TableHead>{t("approvals.field.step")}</TableHead>
          <TableHead>{t("approvals.field.outcome")}</TableHead>
          <TableHead>{t("approvals.field.decidedBy")}</TableHead>
          <TableHead>{t("approvals.field.decidedAt")}</TableHead>
          <TableHead>{t("approvals.field.comment")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {props.decisions.map((decision) => (
          <TableRow key={decision.id}>
            <TableCell>{props.stepName(decision.step)}</TableCell>
            <TableCell>
              <Badge variant={decision.outcome === "approve" ? "success" : "destructive"}>
                {word("outcome", outcomes, decision.outcome)}
              </Badge>
            </TableCell>
            <TableCell>
              <Inline gap="sm" wrap>
                <PersonId id={decision.decidedBy} />
                {decision.onBehalfOf === null ? null : (
                  <Text as="span" tone="muted" size="sm">
                    {t("approvals.panel.onBehalfOf")} <PersonId id={decision.onBehalfOf} />
                  </Text>
                )}
              </Inline>
            </TableCell>
            <TableCell nowrap>{dateTime(decision.decidedAt)}</TableCell>
            <TableCell>{decision.comment ?? ""}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** The question before a withdrawal (it cannot be taken back: a final request is never reopened). Open while `request` is given. */
function WithdrawDialog(props: {
  readonly request: RequestResponse | undefined;
  readonly onClose: () => void;
  readonly onChanged: () => void;
  readonly onStale: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { request, onStale, onClose } = props;
  const code = change.problem?.code;
  // A refusal that says the request is not pending any more: the panel reads it again.
  useEffect(() => {
    if (code !== undefined && staleCodes.has(code)) {
      onStale();
    }
  }, [code, onStale]);
  return (
    <ConfirmDialog
      open={request !== undefined}
      title={t("approvals.withdraw.title")}
      confirmLabel={t("approvals.panel.withdraw")}
      cancelLabel={t("approvals.cancel")}
      destructive
      pending={change.pending}
      onCancel={onClose}
      onConfirm={() => {
        if (request === undefined) {
          return;
        }
        void change
          .run(
            (idempotencyKey) =>
              client
                .post("/api/v1/approvals/requests/{requestId}/actions/withdraw", {
                  path: { requestId: request.id },
                  headers: { "Idempotency-Key": idempotencyKey },
                })
                // A withdrawal answers `204`, which the client returns as `undefined`; `true` tells it from a failure, which `run` also answers with `undefined`.
                .then(() => true as const),
            { success: t("approvals.withdraw.done") },
          )
          .then((done) => {
            if (done === true) {
              props.onChanged();
              onClose();
            }
          });
      }}
    >
      <Text>{t("approvals.withdraw.detail", { title: request?.subject.title ?? "" })}</Text>
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
    </ConfirmDialog>
  );
}
