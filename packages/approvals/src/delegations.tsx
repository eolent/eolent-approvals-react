import { useState } from "react";
import type { ReactNode } from "react";
import { usePermission } from "@eolent/core/react";
import { ProblemAlert, useDate, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions, useValidation } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Inline,
  Page,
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
import { useClient } from "./client.tsx";
import { PersonId } from "./inbox.tsx";
import type { DelegationBody, DelegationResponse } from "./types.ts";

/** Managing other people's delegations (everyone manages their own, PRD section 6). */
export const manageDelegations = "Approvals.Delegations.Manage";

const today = (): string => new Date().toISOString().slice(0, 10);

/** Where a delegation stands on a day: `upcoming` before `from`, `active` from `from` to `to` inclusive, `ended` after `to`. The dates are calendar dates, so the days compare as text. */
export function delegationState(
  delegation: Pick<DelegationResponse, "from" | "to">,
  day: string,
): "upcoming" | "active" | "ended" {
  if (day < delegation.from) {
    return "upcoming";
  }
  return day > delegation.to ? "ended" : "active";
}

/** The flow names of a text field: the names separated by commas or line breaks, trimmed; none is `null` (every flow). */
export function parseFlows(text: string): readonly string[] | null {
  const names = text
    .split(/[\n,]/)
    .map((name) => name.trim())
    .filter((name) => name !== "");
  return names.length === 0 ? null : [...new Set(names)];
}

/**
 * The delegations: a person names another person who decides in their place for a date range, optionally for named flows only (`GET`, `POST` and `DELETE /api/v1/approvals/delegations`). Removing one ends it
 * at once and does not undo decisions already taken. A person with `Approvals.Delegations.Manage` also sees the delegations of others and may create one for another delegator.
 */
export function DelegationsPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const date = useDate();
  const { result, reload } = useResource(
    (signal) => client.get("/api/v1/approvals/delegations", { signal }),
    [client],
  );
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<DelegationResponse | undefined>(undefined);
  const day = today();
  return (
    <Page
      title={t("approvals.delegations.title")}
      gap="xl"
      actions={
        <Button
          onClick={() => {
            setCreating(true);
          }}
        >
          {t("approvals.delegations.new")}
        </Button>
      }
    >
      <Text tone="muted">{t("approvals.delegations.intro")}</Text>
      {result.state === "loading" ? <Spinner label={t("shell.loading")} /> : null}
      {result.state === "failed" ? <ProblemAlert problem={result.problem} onRetry={reload} /> : null}
      {result.state === "done" ? (
        result.value.items.length === 0 ? (
          <EmptyState>{t("approvals.delegations.empty")}</EmptyState>
        ) : (
          <Table aria-label={t("approvals.delegations.title")}>
            <TableHeader>
              <TableRow>
                <TableHead>{t("approvals.delegations.delegator")}</TableHead>
                <TableHead>{t("approvals.delegations.delegate")}</TableHead>
                <TableHead>{t("approvals.delegations.from")}</TableHead>
                <TableHead>{t("approvals.delegations.to")}</TableHead>
                <TableHead>{t("approvals.delegations.flows")}</TableHead>
                <TableHead>{t("approvals.field.state")}</TableHead>
                <TableHead>{t("approvals.inbox.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.value.items.map((delegation) => {
                const state = delegationState(delegation, day);
                return (
                  <TableRow key={delegation.id}>
                    <TableCell>
                      <PersonId id={delegation.delegatorId} />
                    </TableCell>
                    <TableCell>
                      <PersonId id={delegation.delegateId} />
                    </TableCell>
                    <TableCell nowrap>{date(delegation.from)}</TableCell>
                    <TableCell nowrap>{date(delegation.to)}</TableCell>
                    <TableCell>
                      {delegation.flows === null || delegation.flows.length === 0 ? (
                        t("approvals.delegations.allFlows")
                      ) : (
                        <Inline gap="sm" wrap>
                          {delegation.flows.map((flow) => (
                            <Badge key={flow} variant="outline">
                              {flow}
                            </Badge>
                          ))}
                        </Inline>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={state === "active" ? "success" : "outline"}>
                        {t(`approvals.delegations.state.${state}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={t("approvals.delegations.removeFor", {
                          person: delegation.delegateId.slice(0, 8),
                        })}
                        onClick={() => {
                          setRemoving(delegation);
                        }}
                      >
                        {t("approvals.delegations.remove")}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )
      ) : null}
      <Dialog
        open={creating}
        title={t("approvals.delegations.new")}
        onClose={() => {
          setCreating(false);
        }}
      >
        {creating ? (
          <NewDelegation
            onCreated={() => {
              setCreating(false);
              reload();
            }}
            onCancel={() => {
              setCreating(false);
            }}
          />
        ) : null}
      </Dialog>
      <RemoveDialog
        key={removing?.id ?? "none"}
        delegation={removing}
        onClose={() => {
          setRemoving(undefined);
        }}
        onRemoved={reload}
      />
    </Page>
  );
}

function NewDelegation(props: { readonly onCreated: () => void; readonly onCancel: () => void }): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const manage = usePermission(manageDelegations);
  const [values, setValues] = useState<Values>(() => ({ from: today(), to: "" }));
  const [rangeError, setRangeError] = useState<string | undefined>(undefined);
  const specs: readonly FieldSpec[] = [
    {
      name: "delegateId",
      label: t("approvals.delegations.delegateId"),
      help: t("approvals.delegations.personHelp"),
      required: true,
      format: "guid",
    },
    { name: "from", label: t("approvals.delegations.from"), type: "date", required: true },
    { name: "to", label: t("approvals.delegations.to"), type: "date", required: true },
    {
      name: "flows",
      label: t("approvals.delegations.flows"),
      help: t("approvals.delegations.flowsHelp"),
      type: "textarea",
    },
    ...(manage
      ? [
          {
            name: "delegatorId",
            label: t("approvals.delegations.delegatorId"),
            help: t("approvals.delegations.delegatorHelp"),
            format: "guid",
          } satisfies FieldSpec,
        ]
      : []),
  ];
  const validation = useValidation(specs);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const valid = validation.check(values);
        const ordered =
          (values.from ?? "") <= (values.to ?? "") || (values.from ?? "") === "" || (values.to ?? "") === "";
        setRangeError(ordered ? undefined : t("approvals.delegations.rangeInvalid"));
        if (!valid || !ordered) {
          return;
        }
        const delegatorId = (values.delegatorId ?? "").trim();
        const flows = parseFlows(values.flows ?? "");
        const body: DelegationBody = {
          delegateId: (values.delegateId ?? "").trim(),
          from: values.from ?? "",
          to: values.to ?? "",
          flows: flows === null ? null : [...flows],
          delegatorId: manage && delegatorId !== "" ? delegatorId : null,
        };
        void change
          .run(
            (key) =>
              client.post("/api/v1/approvals/delegations", { body, headers: { "Idempotency-Key": key } }),
            {
              create: true,
            },
          )
          .then((created) => {
            if (created !== undefined) {
              props.onCreated();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="new-delegation"
          specs={specs}
          values={values}
          errors={{
            ...validation.errors,
            ...(rangeError === undefined ? {} : { to: rangeError }),
            ...change.fields,
          }}
          disabled={change.pending}
          onChange={(name, value) => {
            const next = { ...values, [name]: value };
            setValues(next);
            validation.edit(name, next);
            setRangeError(undefined);
          }}
        />
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          <Button variant="outline" onClick={props.onCancel}>
            {t("approvals.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending}>
            {t("approvals.delegations.create")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function RemoveDialog(props: {
  readonly delegation: DelegationResponse | undefined;
  readonly onClose: () => void;
  readonly onRemoved: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { delegation } = props;
  return (
    <ConfirmDialog
      open={delegation !== undefined}
      title={t("approvals.delegations.removeTitle")}
      confirmLabel={t("approvals.delegations.remove")}
      cancelLabel={t("approvals.cancel")}
      destructive
      pending={change.pending}
      onCancel={props.onClose}
      onConfirm={() => {
        if (delegation === undefined) {
          return;
        }
        void change
          .run(
            () =>
              client
                .delete("/api/v1/approvals/delegations/{delegationId}", {
                  path: { delegationId: delegation.id },
                })
                // A removal answers `204`, which the client returns as `undefined`; `true` tells it from a failure, which `run` also answers with `undefined`.
                .then(() => true as const),
            { success: t("approvals.delegations.removed") },
          )
          .then((done) => {
            if (done === true) {
              props.onRemoved();
              props.onClose();
            }
          });
      }}
    >
      <Text>{t("approvals.delegations.removeDetail")}</Text>
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
    </ConfirmDialog>
  );
}
