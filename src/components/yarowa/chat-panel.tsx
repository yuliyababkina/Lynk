/**
 * @custom   Conversation view: a thread grouped by day with system rows, context
 *           chips and a composer, or a read-only notice. shadcn has no chat or
 *           message-thread component. Composes Button, Badge and Textarea.
 * @approved Yuliya Babkina, 2026-11-12
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Lock, Send, SlidersHorizontal, ClipboardList, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import { Heading, Text } from "@/shared/ui/typography";
import type { ChatContext, ChatMessage, ChatSide } from "@/types";

/*
 * The one conversation view, used by all three roles. It renders a single
 * relationship's messages and knows nothing about who is talking to whom —
 * callers pass the already-scoped list and say which side is reading, which is
 * what keeps one principal's thread out of another's (requirement 1).
 *
 * It holds no files and changes no data (requirement 4): a context chip only
 * navigates, via onOpenContext.
 */

export interface ChatPanelProps {
  /** Already scoped to one relationship by the caller. */
  messages: ChatMessage[];
  /** Which side is reading — decides alignment and what counts as "mine". */
  side: ChatSide;
  /** Shown above the thread, e.g. the principal or the supplier company. */
  title: string;
  subtitle?: string;
  /** Renders the close (X) in this panel's own header, so the surface holding
   * it — dock or Sheet — doesn't have to add a second header bar above it. */
  onClose?: () => void;
  onSend?: (body: string, context?: ChatContext) => void | Promise<void>;
  /** Opening the thing a message is about. Navigation only — never an action. */
  onOpenContext?: (context: ChatContext) => void;
  /** Whether a context can be opened; one that can't shows as a plain label. Default: all. */
  canOpenContext?: (context: ChatContext) => boolean;
  /**
   * Set when the relationship can no longer be written to (rejected, inactive).
   * The thread stays readable — the history is the point — and the composer is
   * replaced by this explanation.
   */
  readOnlyReason?: string;
  /** Pre-filled composer text, e.g. when opened from a ticket's Chat button. */
  draft?: string;
  /** Pre-attached context, travelling with that draft. */
  draftContext?: ChatContext;
  className?: string;
}

const CONTEXT_ICON: Record<ChatContext["type"], typeof FileText> = {
  document: FileText,
  "data-change": SlidersHorizontal,
  "onboarding-case": ClipboardList,
};

/** Date header text: Today / Yesterday / an explicit date for anything older. */
function dayLabel(iso: string, t: (s: string, v?: Record<string, string | number>) => string): string {
  const d = new Date(iso);
  const today = new Date();
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(today) - midnight(d)) / 86_400_000);
  if (days === 0) return t("Today");
  if (days === 1) return t("Yesterday");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Same initials-avatar treatment the header and sidebar already use. */
function Initials({ name, muted }: { name: string; muted?: boolean }) {
  const initials = name
    .split(" ")
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
  return (
    <Avatar aria-hidden="true" className="size-7 shrink-0">
      <AvatarFallback
        className={muted ? "bg-secondary text-muted-foreground" : "bg-primary text-primary-foreground"}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

function ContextChip({
  context,
  onOpen,
}: {
  context: ChatContext;
  onOpen?: (c: ChatContext) => void;
}) {
  const { t } = useI18n();
  const Icon = CONTEXT_ICON[context.type];
  const label =
    context.type === "document"
      ? t("Open document")
      : context.type === "data-change"
        ? t("Open request")
        : t("Open application");

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      onClick={() => onOpen?.(context)}
      disabled={!onOpen}
      className={cn(
        "mt-2 h-auto max-w-full justify-start gap-1.5 border-border bg-background px-2 py-1 font-normal whitespace-normal disabled:opacity-100",
        onOpen ? "hover:bg-secondary/60 dark:hover:bg-secondary/60" : "hover:bg-background"
      )}
      title={onOpen ? label : undefined}
    >
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate font-medium">{context.label}</span>
      {onOpen && <span className="shrink-0 text-muted-foreground">· {label}</span>}
    </Button>
  );
}

/** A lifecycle note — centred, no avatar, visually not a person talking. */
function SystemRow({
  message,
  onOpenContext,
}: {
  message: ChatMessage;
  onOpenContext?: (c: ChatContext) => void;
}) {
  return (
    <li className="flex flex-col items-center text-center">
      <div className="max-w-[85%] rounded-lg bg-secondary/60 px-3 py-2">
        <p className="text-xs text-muted-foreground">{message.body}</p>
        {message.context && <ContextChip context={message.context} onOpen={onOpenContext} />}
      </div>
      <span className="mt-1 text-[11px] text-muted-foreground">{time(message.createdAt)}</span>
    </li>
  );
}

function MessageRow({
  message,
  mine,
  onOpenContext,
}: {
  message: ChatMessage;
  mine: boolean;
  onOpenContext?: (c: ChatContext) => void;
}) {
  const { t } = useI18n();
  return (
    <li className={cn("flex gap-2", mine && "flex-row-reverse")}>
      <Initials name={message.authorName} muted={!mine} />
      <div className={cn("min-w-0 max-w-[80%]", mine && "items-end text-right")}>
        {/* Requirement 5: company, person, role — in that order, every message. */}
        <div className={cn("flex flex-wrap items-baseline gap-x-1.5", mine && "justify-end")}>
          <Text variant="label" as="span">
            {message.authorCompany} <span className="text-muted-foreground">|</span> {message.authorName}
            {message.authorInactive && (
              <span className="font-normal text-muted-foreground"> ({t("inactive")})</span>
            )}
          </Text>
          {message.authorRole && (
            <span className="text-[11px] text-muted-foreground">{message.authorRole}</span>
          )}
        </div>
        <div
          className={cn(
            "mt-1 inline-block rounded-lg px-3 py-2 text-left",
            mine ? "bg-primary text-primary-foreground" : "bg-secondary"
          )}
        >
          <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
        </div>
        {message.context && (
          <div className={cn(mine && "flex justify-end")}>
            <ContextChip context={message.context} onOpen={onOpenContext} />
          </div>
        )}
        <div className="mt-0.5 text-[11px] text-muted-foreground">{time(message.createdAt)}</div>
      </div>
    </li>
  );
}

/* Keyed by the draft and the context it carries. Opening from a different
   ticket replaces whatever was half-typed for the previous one rather than
   silently keeping the old draft and its link — by being a new panel, not by an
   effect that overwrites state. Anything else leaves what the user typed. */
export function ChatPanel(props: ChatPanelProps) {
  const { draft = "", draftContext } = props;
  return <ChatPanelBody key={`${draft}|${draftContext?.type ?? ""}:${draftContext?.id ?? ""}`} {...props} />;
}

function ChatPanelBody({
  messages,
  side,
  title,
  subtitle,
  onClose,
  onSend,
  onOpenContext,
  canOpenContext,
  readOnlyReason,
  draft = "",
  draftContext,
  className,
}: ChatPanelProps) {
  /* The opener for one message's chip, or none when that context can't be opened. */
  const openerFor = (context?: ChatContext) =>
    context && (canOpenContext?.(context) ?? true) ? onOpenContext : undefined;
  const { t } = useI18n();
  const [body, setBody] = useState(draft);
  const [context, setContext] = useState<ChatContext | undefined>(draftContext);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const seenIds = useRef(new Set(messages.map((m) => m.id)));
  const [announcement, setAnnouncement] = useState("");

  /* Screen readers get told about messages that arrive from the other side.
     Your own send is not announced — you already know what you just wrote. */
  useEffect(() => {
    const incoming = messages.filter((m) => !seenIds.current.has(m.id) && m.authorSide !== side);
    messages.forEach((m) => seenIds.current.add(m.id));
    const latest = incoming[incoming.length - 1];
    if (latest) {
      setAnnouncement(
        t("New message from {sender}: {body}", { sender: latest.authorName, body: latest.body })
      );
    }
  }, [messages, side, t]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  // Group by calendar day so the thread gets dividers rather than a flat run.
  const days = useMemo(() => {
    const out: { key: string; label: string; items: ChatMessage[] }[] = [];
    for (const m of messages) {
      const key = m.createdAt.slice(0, 10);
      const last = out[out.length - 1];
      if (last?.key === key) last.items.push(m);
      else out.push({ key, label: dayLabel(m.createdAt, t), items: [m] });
    }
    return out;
  }, [messages, t]);

  const canSend = body.trim().length > 0 && !sending && !readOnlyReason;

  async function submit() {
    if (!canSend) return;
    setSending(true);
    try {
      await onSend?.(body.trim(), context);
      setBody("");
      setContext(undefined);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={cn("flex min-h-0 flex-col", className)} aria-label={t("Conversation")}>
      <header className="flex shrink-0 items-start gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <Heading level={4} as="h3" className="truncate">{title}</Heading>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            aria-label={t("Close")}
            className="h-auto shrink-0 rounded-md border-0 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
          >
            <X className="size-[18px]" />
          </Button>
        )}
      </header>

      {/* Polite, so a message arriving mid-task doesn't interrupt the reader. */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("No messages yet. Start the conversation below.")}
          </p>
        ) : (
          days.map((day) => (
            <div key={day.key}>
              <div className="my-3 flex items-center gap-2">
                <span className="h-px flex-1 bg-border" />
                <Text variant="small" as="span">{day.label}</Text>
                <span className="h-px flex-1 bg-border" />
              </div>
              <ul className="space-y-4">
                {day.items.map((m) =>
                  m.authorSide === "system" ? (
                    <SystemRow key={m.id} message={m} onOpenContext={openerFor(m.context)} />
                  ) : (
                    <MessageRow
                      key={m.id}
                      message={m}
                      mine={m.authorSide === side}
                      onOpenContext={openerFor(m.context)}
                    />
                  )
                )}
              </ul>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <footer className="shrink-0 border-t border-border p-3">
        {readOnlyReason ? (
          <div className="flex items-start gap-2 rounded-lg bg-secondary/60 px-3 py-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">{readOnlyReason}</p>
          </div>
        ) : (
          <>
            {context && (
              <div className="mb-2 flex items-center gap-2">
                <Badge variant="neutral" className="min-w-0">
                  <FileText className="h-3 w-3 shrink-0" />
                  <span className="truncate">{context.label}</span>
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setContext(undefined)}
                  className="h-auto shrink border-0 p-0 font-normal whitespace-normal text-muted-foreground hover:bg-transparent hover:text-foreground dark:hover:bg-transparent"
                >
                  {t("Remove link")}
                </Button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  // Enter sends, Shift+Enter breaks the line — the convention
                  // the decline-comment field already uses.
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                rows={2}
                aria-label={t("Write a message")}
                placeholder={t("Write a message…")}
                className="field-sizing-fixed min-h-[2.5rem] flex-1 border-border bg-background p-2 text-sm"
              />
              <Button variant="default" size="sm" disabled={!canSend} onClick={submit}>
                <Send className="h-4 w-4" />
                <span className="sr-only">{t("Send")}</span>
              </Button>
            </div>
          </>
        )}
      </footer>
    </section>
  );
}
