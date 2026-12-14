import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ProblemAlert, useT } from "@eolent/shell";
import { newIdempotencyKey, useChange, useResource } from "@eolent/shell/data";
import {
  Badge,
  Button,
  Detail,
  DetailList,
  Dialog,
  DialogFooter,
  EmptyState,
  FormField,
  Inline,
  Link,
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
  Textarea,
} from "@eolent/ui";
import { useClient, usePersonLabel } from "./client.tsx";
import { useDateTime } from "./format.ts";
import { staleCodes } from "./types.ts";
import type { DecideBody, InboxItemResponse, Outcome } from "./types.ts";

/** The longest comment the backend takes (PRD D1). */
const maxComment = 2000;

/** A link the owning module supplied: a path of the application or an `http(s)` address; anything else (a `javascript:` URL, say) is not shown as a link. */
export function safeHref(link: string | null | undefined): string | undefined {
  if (link === null || link === undefined || link === "") {
    return undefined;
  }
  return (link.startsWith("/") && !link.startsWith("//")) || /^https?:\/\//i.test(link) ? link : undefined;
}

/** The title of the record that is being approved, as a link to it when the owning module gave one. */
export function SubjectTitle(props: {
  readonly title: string;
  readonly link?: string | null | undefined;
}): ReactNode {
  const href = safeHref(props.link);
  return href === undefined ? props.title : <Link href={href}>{props.title}</Link>;
}

/**
 * A person as the API names them: an id only (the module has no directory of its own). With a `personName` reader on the `ApprovalsClientProvider` the name is shown (the short id until it is read, and
 * when it cannot be); without one the short id, in a monospace face, with the whole id as the title.
 */
export function PersonId(props: { readonly id: string }): ReactNode {
  const { label, named } = usePersonLabel(props.id);
  return (
    <Text as="span" mono={!named} title={props.id}>
      {label}
    </Text>
  );
}

function OnBehalfBadge(props: { readonly id: string }): ReactNode {
  const t = useT();
  return (
    <Badge variant="secondary">
      {t("approvals.inbox.onBehalfOf", { person: usePersonLabel(props.id).label })}
    </Badge>
  );
}

/**
 * **My approvals**: the steps that wait for the signed-in person (`GET /api/v1/approvals/inbox`), oldest first as the backend sorts them, each with a button that opens the decision dialog. Deciding is
 * never a permission: the backend returns only the steps the person is an assignee or an active delegate of.
 */
export function MyApprovalsPage(): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const inbox = useResource((signal) => client.get("/api/v1/approvals/inbox", { signal }), [client]);
  const [deciding, setDeciding] = useState<InboxItemResponse | undefined>(undefined);
  const { result, reload } = inbox;
  return (
    <Page title={t("approvals.inbox.title")} gap="xl">
      {result.state === "loading" ? <Spinner label={t("shell.loading")} /> : null}
      {result.state === "failed" ? <ProblemAlert problem={result.problem} onRetry={reload} /> : null}
      {result.state === "done" ? (
        result.value.items.length === 0 ? (
          <EmptyState>{t("approvals.inbox.empty")}</EmptyState>
        ) : (
          <>
            <Text tone="muted">{t("approvals.inbox.count", { count: result.value.items.length })}</Text>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("approvals.field.subject")}</TableHead>
                  <TableHead>{t("approvals.field.flow")}</TableHead>
                  <TableHead>{t("approvals.field.step")}</TableHead>
                  <TableHead>{t("approvals.field.dueAt")}</TableHead>
                  <TableHead>{t("approvals.field.requestedAt")}</TableHead>
                  <TableHead>
                    <Text as="span" size="sm">
                      {t("approvals.inbox.actions")}
                    </Text>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.value.items.map((item) => (
                  <TableRow key={`${item.requestId}:${String(item.stepIndex)}`}>
                    <TableCell>
                      <SubjectTitle title={item.subject.title} link={item.subject.link} />
                      <Text tone="muted" size="sm">
                        {item.subject.module} / {item.subject.entityType}
                      </Text>
                    </TableCell>
                    <TableCell>{item.flow}</TableCell>
                    <TableCell>
                      <Inline gap="sm" wrap>
                        {item.stepName}
                        {item.onBehalfOf === null ? null : <OnBehalfBadge id={item.onBehalfOf} />}
                      </Inline>
                    </TableCell>
                    <TableCell nowrap>
                      <Inline gap="sm">
                        {dateTime(item.dueAt)}
                        {item.dueAt !== null && new Date(item.dueAt).getTime() < Date.now() ? (
                          <Badge variant="destructive">{t("approvals.inbox.overdue")}</Badge>
                        ) : null}
                      </Inline>
                    </TableCell>
                    <TableCell nowrap>{dateTime(item.createdAt)}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        aria-label={t("approvals.inbox.decideAbout", { title: item.subject.title })}
                        onClick={() => {
                          setDeciding(item);
                        }}
                      >
                        {t("approvals.inbox.decide")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )
      ) : null}
      <DecisionDialog
        item={deciding}
        onClose={() => {
          setDeciding(undefined);
        }}
        onChanged={reload}
      />
    </Page>
  );
}

/**
 * The decision dialog of one step of the inbox: approve, or reject with a comment (required for a reject, up to 2000 characters). `onChanged` runs after a decision was recorded and also when the backend
 * answered that the screen is out of date (the step moved on, the person already decided, the request is no longer pending), so the list behind the dialog is reloaded; the dialog then keeps showing the
 * backend's problem (its title) until it is closed. The dialog is open while `item` is given.
 */
export function DecisionDialog(props: {
  readonly item: InboxItemResponse | undefined;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const { item } = props;
  return (
    <Dialog open={item !== undefined} title={t("approvals.decision.title")} onClose={props.onClose}>
      {item === undefined ? null : (
        <DecisionForm
          key={`${item.requestId}:${String(item.stepIndex)}`}
          item={item}
          onClose={props.onClose}
          onChanged={props.onChanged}
        />
      )}
    </Dialog>
  );
}

function DecisionForm(props: {
  readonly item: InboxItemResponse;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { item, onChanged } = props;
  const [comment, setComment] = useState("");
  const [missing, setMissing] = useState(false);
  const code = change.problem?.code;
  // A refusal that says the screen is old: the list behind the dialog is read again at once.
  useEffect(() => {
    if (code !== undefined && staleCodes.has(code)) {
      onChanged();
    }
  }, [code, onChanged]);

  const attempt = useRef<{ readonly fingerprint: string; readonly key: string } | undefined>(undefined);
  // The same key for every retry of the same decision, a new one when the decision changes (Approve, then Reject): the key with another body would be refused.
  const keyFor = (body: DecideBody): string => {
    const fingerprint = JSON.stringify(body);
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: newIdempotencyKey() };
    }
    return attempt.current.key;
  };

  const decide = (outcome: Outcome): void => {
    const text = comment.trim();
    if (outcome === "reject" && text === "") {
      setMissing(true);
      return;
    }
    setMissing(false);
    const body: DecideBody = { step: item.stepIndex, outcome, comment: text === "" ? null : text };
    void change
      .run(
        () =>
          client.post("/api/v1/approvals/requests/{requestId}/actions/decide", {
            path: { requestId: item.requestId },
            body,
            headers: { "Idempotency-Key": keyFor(body) },
          }),
        { success: t(outcome === "approve" ? "approvals.decision.approved" : "approvals.decision.rejected") },
      )
      .then((decided) => {
        if (decided !== undefined) {
          onChanged();
          props.onClose();
        }
      });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      {/* The gap is the `xl` step (24px) on purpose: the footer of a dialog is sticky inside this form and the form ends where the footer's negative bottom margin ends, so a smaller gap lets the footer cover the help or the error of the field above it. */}
      <Stack gap="xl">
        <Text as="div" weight="semibold">
          <SubjectTitle title={item.subject.title} link={item.subject.link} />
        </Text>
        <DetailList columns={2}>
          <Detail label={t("approvals.field.flow")}>{item.flow}</Detail>
          <Detail label={t("approvals.field.step")}>{item.stepName}</Detail>
        </DetailList>
        <FormField
          htmlFor="decision-comment"
          label={t("approvals.field.comment")}
          help={t("approvals.decision.commentHelp")}
          error={missing ? t("approvals.decision.commentRequired") : undefined}
        >
          <Textarea
            id="decision-comment"
            value={comment}
            maxLength={maxComment}
            disabled={change.pending}
            aria-invalid={missing}
            aria-describedby={missing ? "decision-comment-error" : "decision-comment-help"}
            onChange={(event) => {
              setComment(event.target.value);
              setMissing(false);
            }}
          />
        </FormField>
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <DialogFooter>
          <Button variant="outline" disabled={change.pending} onClick={props.onClose}>
            {t("approvals.cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={change.pending}
            onClick={() => {
              decide("reject");
            }}
          >
            {t("approvals.decision.reject")}
          </Button>
          <Button
            disabled={change.pending}
            onClick={() => {
              decide("approve");
            }}
          >
            {t("approvals.decision.approve")}
          </Button>
        </DialogFooter>
      </Stack>
    </form>
  );
}
