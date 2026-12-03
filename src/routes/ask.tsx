import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Cloud,
  FileText,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/studio/AppShell";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/metadata";
import { getProviderStatus } from "@/lib/providers.functions";
import { listProjects } from "@/lib/studio.functions";
import { listLibrary, type LibraryItem } from "@/lib/studio-store";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

export const Route = createFileRoute("/ask")({
  head: () =>
    pageHead(
      "Ask your documents",
      "Describe what you need and get an answer drawn from your saved cloud documents, generated with the AI Gateway.",
    ),
  component: AskPage,
});

const examples = [
  "Summarise every selected document with the key dates and deadlines.",
  "Which document mentions a payment amount, and what is it?",
  "Compare these documents and list what is missing from each.",
];

type CloudProject = Awaited<ReturnType<typeof listProjects>>[number];

function fileSummary(project: CloudProject) {
  const files = (project.payload as { files?: { name?: string; text?: string }[] } | null)?.files;
  if (!Array.isArray(files)) return { count: 0, readable: 0 };
  return {
    count: files.length,
    readable: files.filter((f) => Boolean(f.text?.trim())).length,
  };
}

function AskPage() {
  const { session, ready } = useSession();
  const [device, setDevice] = useState<LibraryItem[]>([]);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [deviceIds, setDeviceIds] = useState<string[]>([]);
  const [text, setText] = useState("");

  const { data: provider } = useQuery({ queryKey: ["provider-status"], queryFn: () => getProviderStatus() });
  const { data: projects = [], isLoading: loadingProjects } = useQuery({
    queryKey: ["ask-projects", session?.user.id],
    queryFn: () => listProjects(),
    enabled: !!session,
  });

  useEffect(() => {
    void listLibrary()
      .then((items) => setDevice(items.filter((i) => Boolean(i.text?.trim()))))
      .catch(() => setDevice([]));
  }, []);

  useEffect(() => {
    if (projects.length) setProjectIds((ids) => (ids.length ? ids : projects.map((p) => p.id)));
  }, [projects]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/ask",
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          const headers: Record<string, string> = {};
          if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
          return headers;
        },
      }),
    [],
  );

  const { messages, sendMessage, status, stop, error, setMessages } = useChat({
    transport,
    onError: (e) => {
      let message = e.message;
      try {
        message = JSON.parse(message).error || message;
      } catch {
        /* keep raw message */
      }
      toast.error("Answer unavailable", { description: message });
    },
  });
  const busy = status === "submitted" || status === "streaming";

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const chosenDevice = device.filter((d) => deviceIds.includes(d.id));
  const hasSelection = projectIds.length > 0 || chosenDevice.length > 0;
  const aiReady = provider?.lovable !== false;

  async function ask(question?: string) {
    const value = (question ?? text).trim();
    if (!value || busy) return;
    if (!session) {
      toast.info("Sign in to ask about your documents");
      return;
    }
    if (!hasSelection) {
      toast.info("Select at least one document");
      return;
    }
    if (!aiReady) {
      toast.error("AI isn't configured yet", { description: "Add LOVABLE_API_KEY in Project Settings → Secrets." });
      return;
    }
    if (question) setText(question);
    else setText("");
    await sendMessage(
      { text: value },
      {
        body: {
          projectIds,
          deviceDocs: chosenDevice.map((d) => ({ name: d.name, text: d.text || "" })),
        },
      },
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="glass rounded-3xl p-8 text-center text-sm text-muted-foreground">Loading your workspace…</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="glass rounded-3xl p-8 text-center">
          <span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Sparkles size={22} />
          </span>
          <h1 className="text-xl font-semibold">Sign in to ask your documents</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your cloud documents and AI answers are tied to your account. Sign in to continue.
          </p>
          <Button asChild className="mt-5 rounded-full">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader
        title="Ask your documents"
        subtitle="Describe what you need — answers are grounded in the documents you select."
      >
        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              stop();
              setMessages([]);
            }}
          >
            <RotateCcw size={14} /> New question
          </Button>
        )}
      </PageHeader>

      {!aiReady && (
        <div className="mb-5 flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/10 p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" />
          <span>
            AI isn't configured on this server yet. Add <code className="font-mono text-xs">LOVABLE_API_KEY</code> in
            Project Settings → Secrets to get answers. The document picker below still works.
          </span>
        </div>
      )}

      {/* Document picker */}
      <section className="glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText size={17} /> Choose documents
          </h2>
          <span className="text-xs text-muted-foreground">
            {projectIds.length + chosenDevice.length} selected
          </span>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Cloud size={13} /> Cloud documents
            </p>
            {loadingProjects ? (
              <p className="text-sm text-muted-foreground">Loading cloud documents…</p>
            ) : projects.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-3 text-sm text-muted-foreground">
                No cloud documents saved yet. Documents saved from the editor appear here.
              </p>
            ) : (
              <div className="space-y-2">
                {projects.map((project) => {
                  const summary = fileSummary(project);
                  const on = projectIds.includes(project.id);
                  return (
                    <label
                      key={project.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${
                        on ? "border-primary/40 bg-primary/[0.05]" : "bg-card/50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setProjectIds((ids) => toggle(ids, project.id))}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{project.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {summary.count} file{summary.count === 1 ? "" : "s"} ·{" "}
                          {summary.readable} readable · {new Date(project.updated_at).toLocaleDateString()}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <HardDrive size={13} /> On this device
            </p>
            {device.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-3 text-sm text-muted-foreground">
                No readable device files. Add a PDF, text or DOCX file in the{" "}
                <Link to="/library" className="text-primary">
                  Library
                </Link>
                .
              </p>
            ) : (
              <div className="space-y-2">
                {device.map((item) => {
                  const on = deviceIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${
                        on ? "border-primary/40 bg-primary/[0.05]" : "bg-card/50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => setDeviceIds((ids) => toggle(ids, item.id))}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {item.pages ? `${item.pages} pages · ` : ""}stays on this device until you ask
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Answers */}
      <div className="mt-6">
        {messages.length === 0 ? (
          <div className="rounded-3xl border border-dashed p-6">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Sparkles size={15} className="text-primary" /> Try asking
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {examples.map((example) => (
                <button
                  key={example}
                  onClick={() => void ask(example)}
                  disabled={busy}
                  className="rounded-full border bg-background/60 px-3 py-1.5 text-left text-xs transition hover:border-primary/40 hover:text-primary active:scale-95"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <Conversation className="max-h-[55dvh]">
            <ConversationContent>
              {messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                    {m.parts.map((p, i) =>
                      p.type === "text" ? (
                        m.role === "user" ? (
                          <span key={i} className="whitespace-pre-wrap">
                            {p.text}
                          </span>
                        ) : (
                          <MessageResponse key={i}>{p.text}</MessageResponse>
                        )
                      ) : null,
                    )}
                  </MessageContent>
                </Message>
              ))}
              {status === "submitted" && <Shimmer>Reading your documents…</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertTriangle size={15} /> The answer could not be generated. Check AI configuration and try again.
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="workspace-composer sticky bottom-0 mt-4 pb-3">
        <PromptInput onSubmit={() => void ask()}>
          <PromptInputTextarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Describe what you need from your documents…"
          />
          <PromptInputFooter>
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <ShieldCheck size={12} /> Only selected documents are sent
            </span>
            <PromptInputSubmit
              status={status}
              onStop={stop}
              disabled={!busy && (!text.trim() || !hasSelection || !aiReady)}
              className="ml-auto h-10 w-10 rounded-full"
            />
          </PromptInputFooter>
        </PromptInput>
      </div>

      <p className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
        <Bot size={12} className="mt-0.5 shrink-0" />
        Answers are generated with the AI Gateway. Manage connected assistants in{" "}
        <Link to="/assistants" className="inline-flex items-center gap-0.5 text-primary">
          Assistants <ArrowUpRight size={11} />
        </Link>
        .
      </p>
    </div>
  );
}
