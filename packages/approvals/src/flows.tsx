import type { ReactNode } from "react";
import { ProblemAlert, useT } from "@eolent/shell";
import { useResource } from "@eolent/shell/data";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import type { FlowResponse, FlowStepResponse } from "./types.ts";

/** The permission of the flows page and of `GET /api/v1/approvals/flows`. */
export const readFlows = "Approvals.Flows.Read";

/**
 * The flows the application declared, read only (`GET /api/v1/approvals/flows`): for each, its version and its steps with the rule, the roles and the tenant settings that name the approvers, the deadline
 * in working days and its calendar, and whether the step has a skip condition or an escalation. Flows are code reviewed in a pull request, never edited here; the named users of a step are set in the
 * tenant's settings.
 */
export function FlowsPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const { result, reload } = useResource(
    (signal) => client.get("/api/v1/approvals/flows", { signal }),
    [client],
  );
  return (
    <Page title={t("approvals.flows.title")} gap="xl">
      <Text tone="muted">{t("approvals.flows.intro")}</Text>
      {result.state === "loading" ? <Spinner label={t("shell.loading")} /> : null}
      {result.state === "failed" ? <ProblemAlert problem={result.problem} onRetry={reload} /> : null}
      {result.state === "done" ? (
        result.value.items.length === 0 ? (
          <EmptyState>{t("approvals.flows.empty")}</EmptyState>
        ) : (
          <Stack gap="lg">
            {result.value.items.map((flow) => (
              <FlowCard key={flow.name} flow={flow} />
            ))}
          </Stack>
        )
      ) : null}
    </Page>
  );
}

function FlowCard(props: { readonly flow: FlowResponse }): ReactNode {
  const t = useT();
  const { flow } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">
          {flow.name}
          <Text as="span" tone="muted" size="sm">
            {" "}
            {t("approvals.panel.version", { version: flow.version })}
          </Text>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table aria-label={t("approvals.flows.stepsOf", { flow: flow.name })}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("approvals.field.step")}</TableHead>
              <TableHead>{t("approvals.field.rule")}</TableHead>
              <TableHead>{t("approvals.flows.roles")}</TableHead>
              <TableHead>{t("approvals.flows.settings")}</TableHead>
              <TableHead>{t("approvals.flows.deadline")}</TableHead>
              <TableHead>{t("approvals.flows.options")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {flow.steps.map((step) => (
              <StepRow key={step.name} step={step} />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function StepRow(props: { readonly step: FlowStepResponse }): ReactNode {
  const t = useT();
  const { step } = props;
  const calendarText = (calendar: string): string =>
    calendars.includes(calendar) ? t(`approvals.calendar.${calendar}`) : calendar;
  return (
    <TableRow>
      <TableCell>{step.name}</TableCell>
      <TableCell>
        {step.rule === "all"
          ? t("approvals.rule.all")
          : step.rule === "any"
            ? t("approvals.rule.any")
            : step.rule}
      </TableCell>
      <TableCell>
        <Names names={step.roles} />
      </TableCell>
      <TableCell>
        <Names names={step.namedUserSettings} mono />
      </TableCell>
      <TableCell>
        {step.deadlineWorkingDays === null
          ? t("approvals.flows.noDeadline")
          : t("approvals.flows.workingDays", {
              count: step.deadlineWorkingDays,
              calendar: calendarText(step.calendar),
            })}
      </TableCell>
      <TableCell>
        <Inline gap="sm" wrap>
          {step.hasSkipCondition ? (
            <Badge variant="outline">{t("approvals.flows.skipCondition")}</Badge>
          ) : null}
          {step.hasEscalation ? <Badge variant="outline">{t("approvals.flows.escalation")}</Badge> : null}
        </Inline>
      </TableCell>
    </TableRow>
  );
}

/** The calendars of spec/jobs.md section 6; another value (a newer backend) is shown as it is. */
const calendars: readonly string[] = ["workingDays", "workingDays:CZ", "workingDays:US"];

function Names(props: { readonly names: readonly string[]; readonly mono?: boolean }): ReactNode {
  return props.names.length === 0 ? (
    "-"
  ) : (
    <Inline gap="sm" wrap>
      {props.names.map((name) => (
        <Text key={name} as="span" mono={props.mono === true}>
          {name}
        </Text>
      ))}
    </Inline>
  );
}
