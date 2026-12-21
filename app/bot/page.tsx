"use client";

import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  Phone,
  Send,
  Terminal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/components/i18n-provider";
import { PageTransition } from "@/components/layout/PageTransition";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type BotStatus = {
  telegram: {
    configured: boolean;
    username: string | null;
    webhookUrl: string;
    secretConfigured: boolean;
  };
  whatsapp: {
    configured: boolean;
    webhookUrl: string;
    verifyTokenConfigured: boolean;
    appSecretConfigured: boolean;
  };
};

type ChatMessage = {
  id: number;
  role: "user" | "bot";
  text: string;
};

export default function BotPage() {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch("/api/bot/status", { cache: "no-store" });
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as BotStatus;
        if (!cancelled) {
          setStatus(payload);
        }
      } catch {
        // Status cards simply stay in loading state.
      }
    }

    void loadStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setMessages((previous) => {
      if (previous.length > 0) {
        return previous;
      }

      return [
        {
          id: 0,
          role: "bot",
          text: [
            t("bot.title"),
            "",
            t("bot.commands"),
            t("bot.cmdStart"),
            t("bot.cmdJobs"),
            t("bot.cmdMatch"),
            t("bot.cmdMarket"),
            t("bot.cmdLang"),
          ].join("\n"),
        },
      ];
    });
  }, [t]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages, sending]);

  async function sendMessage(raw: string) {
    const message = raw.trim();
    if (!message || sending) {
      return;
    }

    setMessages((previous) => [
      ...previous,
      { id: nextId.current++, role: "user", text: message },
    ]);
    setInput("");
    setSending(true);

    try {
      const response = await fetch("/api/bot/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, locale }),
      });
      const payload = (await response.json()) as { text?: string; error?: string };

      setMessages((previous) => [
        ...previous,
        {
          id: nextId.current++,
          role: "bot",
          text: response.ok && payload.text ? payload.text : payload.error ?? t("common.error"),
        },
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        { id: nextId.current++, role: "bot", text: t("common.error") },
      ]);
    } finally {
      setSending(false);
    }
  }

  const examples = ["/start", "/jobs infirmier Alger", "/match comptable, fiscalité", "/jobs react", "/market", "/lang ar"];

  return (
    <PageTransition className="space-y-8">
      <section className="space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-3 py-1 text-xs font-semibold text-muted-foreground">
          <Terminal className="size-3.5" /> Telegram · WhatsApp · Web
        </span>
        <h1 className="text-3xl font-bold sm:text-4xl">{t("bot.title")}</h1>
        <p className="max-w-3xl text-muted-foreground">{t("bot.subtitle")}</p>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Bot className="size-5 text-primary" /> {t("bot.demoTitle")}
            </CardTitle>
            <CardDescription>{t("bot.demoDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              ref={scrollRef}
              className="flex h-80 flex-col gap-3 overflow-y-auto rounded-2xl border border-border/70 bg-muted/35 p-4"
            >
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    message.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm shadow-sm",
                      message.role === "user"
                        ? "rounded-ee-md bg-primary text-primary-foreground"
                        : "rounded-es-md border border-border/70 bg-card text-card-foreground"
                    )}
                  >
                    {message.text}
                  </div>
                </div>
              ))}

              {sending ? (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-es-md border border-border/70 bg-card px-4 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> {t("bot.thinking")}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => void sendMessage(example)}
                  disabled={sending}
                  className="rounded-full border border-border/70 bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground disabled:opacity-60"
                >
                  {example}
                </button>
              ))}
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={t("bot.placeholder")}
                maxLength={300}
                className="min-w-0 flex-1 rounded-xl border border-border/70 bg-background px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              />
              <Button type="submit" disabled={sending || !input.trim()} className="rounded-xl">
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                {t("bot.send")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-lg">
                <span className="inline-flex items-center gap-2">
                  <MessageCircle className="size-5 text-sky-500" /> {t("bot.telegram")}
                </span>
                {status ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      status.telegram.configured
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {status.telegram.configured ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : null}
                    {status.telegram.configured
                      ? t("bot.configured")
                      : t("bot.notConfigured")}
                  </span>
                ) : null}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {status?.telegram.configured && status.telegram.username ? (
                <a
                  href={`https://t.me/${status.telegram.username}`}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants(), "w-full rounded-xl")}
                >
                  <ExternalLink className="size-4" /> {t("bot.openTelegram")} @
                  {status.telegram.username}
                </a>
              ) : (
                <p className="text-muted-foreground">{t("bot.setupTelegram")}</p>
              )}
              <div className="rounded-xl bg-muted/60 p-3">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {t("bot.setupTitle")}
                </p>
                <code className="block break-all text-[11px]">
                  {status?.telegram.webhookUrl ?? "/api/bot/telegram"}
                </code>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 text-lg">
                <span className="inline-flex items-center gap-2">
                  <Phone className="size-5 text-emerald-500" /> {t("bot.whatsapp")}
                </span>
                {status ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      status.whatsapp.configured
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {status.whatsapp.configured ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : null}
                    {status.whatsapp.configured
                      ? t("bot.configured")
                      : t("bot.notConfigured")}
                  </span>
                ) : null}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">{t("bot.setupWhatsApp")}</p>
              <div className="rounded-xl bg-muted/60 p-3">
                <code className="block break-all text-[11px]">
                  {status?.whatsapp.webhookUrl ?? "/api/bot/whatsapp"}
                </code>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/70 bg-card/85 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">{t("bot.commands")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{t("bot.cmdStart")}</p>
              <p>{t("bot.cmdJobs")}</p>
              <p>{t("bot.cmdMatch")}</p>
              <p>{t("bot.cmdMarket")}</p>
              <p>{t("bot.cmdLang")}</p>
            </CardContent>
          </Card>
        </div>
      </section>
    </PageTransition>
  );
}
