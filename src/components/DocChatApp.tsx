"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FileType,
  Loader2,
  Menu,
  Moon,
  Printer,
  Send,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { DocumentPreviewPanel } from "@/components/DocumentPreviewPanel";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import { Sidebar } from "@/components/Sidebar";
import type {
  ChatMessage,
  Conversation,
  ParsedDocument,
} from "@/types/docchat";

const STORAGE_KEY_CONVS = "docchat_conversations_v1";
const STORAGE_KEY_THEME = "docchat_theme_v1";

const SAMPLE_CSV_CONTENT = `Data,Regiao,Categoria,Produto,Vendedor,Quantidade,Receita_BRL,Custo_BRL
2026-01-05,Sudeste,Software,Plano Pro Anual,Ana Silva,4,19200.00,3200.00
2026-01-08,Sul,Consultoria,Implantacao BI,Bruno Costa,2,15000.00,6000.00
2026-01-12,Nordeste,Software,Plano Essencial,Carla Mendes,9,10800.00,1800.00
2026-01-15,Sudeste,Treinamento,Workshop Dados,Ana Silva,3,7500.00,2100.00
2026-01-19,Centro-Oeste,Software,Plano Pro Anual,Diego Rocha,2,9600.00,1600.00
2026-02-03,Sudeste,Software,Plano Enterprise,Ana Silva,1,28000.00,4500.00
2026-02-07,Sul,Software,Plano Pro Anual,Bruno Costa,5,24000.00,4000.00
2026-02-11,Nordeste,Consultoria,Auditoria SQL,Carla Mendes,3,18900.00,7200.00
2026-02-18,Norte,Treinamento,Workshop Dados,Diego Rocha,4,10000.00,2800.00
2026-02-24,Sudeste,Consultoria,Implantacao BI,Ana Silva,2,16000.00,6400.00
2026-03-04,Sul,Software,Plano Enterprise,Bruno Costa,2,56000.00,9000.00
2026-03-09,Nordeste,Software,Plano Pro Anual,Carla Mendes,6,28800.00,4800.00
2026-03-14,Sudeste,Software,Plano Essencial,Ana Silva,12,14400.00,2400.00
2026-03-21,Centro-Oeste,Consultoria,Auditoria SQL,Diego Rocha,2,12600.00,4800.00
2026-03-28,Norte,Software,Plano Pro Anual,Diego Rocha,3,14400.00,2400.00`;

function createEmptyConversation(): Conversation {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "Nova conversa",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function DocChatApp() {
  const [documents, setDocuments] = useState<ParsedDocument[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>("");
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Hydrate theme & conversations from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      } else if (
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        setTheme("dark");
        document.documentElement.classList.add("dark");
      }

      const savedConvs = localStorage.getItem(STORAGE_KEY_CONVS);
      if (savedConvs) {
        const parsed = JSON.parse(savedConvs) as Conversation[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversations(parsed);
          setActiveConversationId(parsed[0].id);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    setConversations((prev) => {
      const first = prev[0] ?? createEmptyConversation();
      setActiveConversationId(first.id);
      return prev.length > 0 ? prev : [first];
    });
  }, []);

  // Persist conversations
  useEffect(() => {
    if (!activeConversationId) return;
    try {
      localStorage.setItem(
        STORAGE_KEY_CONVS,
        JSON.stringify(conversations.slice(0, 20))
      );
    } catch {
      // Ignore quota errors
    }
  }, [conversations, activeConversationId]);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeConversationId) ??
      conversations[0]
    );
  }, [conversations, activeConversationId]);

  const activeDocs = useMemo(
    () => documents.filter((d) => d.active),
    [documents]
  );

  const previewDoc = useMemo(
    () => documents.find((d) => d.id === previewDocId) ?? null,
    [documents, previewDocId]
  );

  const suggestedQuestions = useMemo(() => {
    const all = activeDocs.flatMap((d) => d.suggestedQuestions ?? []);
    return [...new Set(all)].slice(0, 4);
  }, [activeDocs]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages, isStreaming]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch {
      // ignore
    }
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIdx = result.indexOf(",");
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () =>
        reject(new Error(`Não foi possível ler o arquivo "${file.name}".`));
      reader.readAsDataURL(file);
    });

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);

    const newDocs: ParsedDocument[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus(
        files.length > 1
          ? `Lendo arquivo ${i + 1}/${files.length}: ${file.name}...`
          : `Analisando "${file.name}"...`
      );
      try {
        const contentBase64 = await fileToBase64(file);

        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            contentBase64,
          }),
        });
        const rawText = await res.text();
        let data: { document?: ParsedDocument; error?: string } = {};
        try {
          data = JSON.parse(rawText) as {
            document?: ParsedDocument;
            error?: string;
          };
        } catch {
          data = {
            error: `Erro HTTP ${res.status} ao enviar "${file.name}".`,
          };
        }

        if (!res.ok || !data.document) {
          throw new Error(data.error ?? `Falha ao processar "${file.name}".`);
        }

        newDocs.push(data.document);
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? err.message
            : `Erro ao enviar "${file.name}".`
        );
      }
    }

    if (newDocs.length > 0) {
      setDocuments((prev) => [...newDocs, ...prev]);
      setPreviewDocId((prev) => prev ?? newDocs[0].id);
    }

    setIsUploading(false);
    setUploadStatus(null);
  };

  const handleLoadSampleCsv = async () => {
    if (isUploading) return;
    setIsUploading(true);
    setUploadError(null);
    setUploadStatus("Carregando CSV de exemplo...");

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: "vendas_trimestre_2026.csv",
          content: SAMPLE_CSV_CONTENT,
        }),
      });
      const rawText = await res.text();
      let data: { document?: ParsedDocument; error?: string } = {};
      try {
        data = JSON.parse(rawText) as {
          document?: ParsedDocument;
          error?: string;
        };
      } catch {
        data = {
          error: `Erro HTTP ${res.status} ao carregar CSV de exemplo.`,
        };
      }

      if (!res.ok || !data.document) {
        throw new Error(
          data.error ?? "Não foi possível carregar o CSV de exemplo."
        );
      }

      setDocuments((prev) => [data.document!, ...prev]);
      setPreviewDocId(data.document.id);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Erro ao carregar CSV de exemplo."
      );
    } finally {
      setIsUploading(false);
      setUploadStatus(null);
    }
  };

  const handleToggleDocument = (id: string) => {
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, active: !d.active } : d))
    );
  };

  const handleRemoveDocument = async (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (previewDocId === id) setPreviewDocId(null);
    try {
      await fetch(`/api/upload?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      // Ignore cleanup errors
    }
  };

  const updateCurrentConversation = (
    updater: (conv: Conversation) => Conversation
  ) => {
    const targetId = activeConversation?.id;
    if (!targetId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === targetId ? updater(c) : c))
    );
  };

  const handleNewConversation = () => {
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    setIsSidebarOpen(false);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyConversation();
        setActiveConversationId(fresh.id);
        return [fresh];
      }
      if (activeConversationId === id) {
        setActiveConversationId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearChat = () => {
    if (isStreaming) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    updateCurrentConversation((c) => ({
      ...c,
      title: "Nova conversa",
      messages: [],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleExportMarkdown = () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    const lines = [
      `# DocChat — ${activeConversation.title}`,
      `Exportado em: ${new Date().toLocaleString("pt-BR")}`,
      `Arquivos ativos: ${activeDocs.map((d) => d.name).join(", ") || "Nenhum"}`,
      "",
      "---",
      "",
    ];
    for (const m of activeConversation.messages) {
      lines.push(`### ${m.role === "user" ? "Você" : "DocChat"}`);
      lines.push(m.content);
      lines.push("");
    }
    const blob = new Blob([lines.join("\n")], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `docchat-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isStreaming) return;
    if (activeDocs.length === 0) {
      setUploadError(
        "Envie ou ative pelo menos um arquivo na barra lateral para fazer perguntas."
      );
      return;
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };

    const assistantMsgId = crypto.randomUUID();
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [
      ...(activeConversation?.messages ?? []),
      userMsg,
      assistantPlaceholder,
    ];

    updateCurrentConversation((c) => ({
      ...c,
      title:
        c.messages.length === 0
          ? text.slice(0, 44) + (text.length > 44 ? "…" : "")
          : c.title,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
    }));

    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: [...(activeConversation?.messages ?? []), userMsg],
          documents: activeDocs,
        }),
      });

      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ?? `Erro HTTP ${response.status} ao consultar a IA.`
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Stream de resposta indisponível.");
      }

      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        const snapshot = accumulated;
        updateCurrentConversation((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId ? { ...m, content: snapshot } : m
          ),
        }));
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        updateCurrentConversation((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId && !m.content
              ? { ...m, content: "_Geração interrompida pelo usuário._" }
              : m
          ),
        }));
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "Erro inesperado ao gerar resposta.";
        updateCurrentConversation((c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: `⚠️ **Não foi possível responder:** ${msg}` }
              : m
          ),
        }));
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const messages = activeConversation?.messages ?? [];

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--bg-canvas)]">
      <Sidebar
        documents={documents}
        conversations={conversations}
        activeConversationId={activeConversation?.id ?? ""}
        previewDocId={previewDocId}
        isUploading={isUploading}
        uploadStatus={uploadStatus}
        uploadError={uploadError}
        isOpen={isSidebarOpen}
        onCloseMobile={() => setIsSidebarOpen(false)}
        onUploadFiles={handleUploadFiles}
        onToggleDocument={handleToggleDocument}
        onPreviewDocument={(id) =>
          setPreviewDocId((prev) => (prev === id ? null : id))
        }
        onRemoveDocument={handleRemoveDocument}
        onNewConversation={handleNewConversation}
        onSelectConversation={(id) => {
          setActiveConversationId(id);
          setIsSidebarOpen(false);
        }}
        onDeleteConversation={handleDeleteConversation}
        onDismissError={() => setUploadError(null)}
      />

      {/* Center workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="no-print flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden"
              aria-label="Abrir barra lateral"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {activeConversation?.title ?? "DocChat"}
              </span>
              {activeDocs.length > 0 && (
                <span className="hidden sm:inline-flex shrink-0 whitespace-nowrap items-center rounded-full bg-teal-600/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-teal-800 dark:bg-teal-400/15 dark:text-teal-300">
                  {activeDocs.length}{" "}
                  {activeDocs.length === 1 ? "arquivo ativo" : "arquivos ativos"}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {documents.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setPreviewDocId((prev) => (prev ? null : documents[0].id))
                }
                title="Alternar prévia do documento"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  previewDoc
                    ? "bg-[var(--accent)]/12 text-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Prévia</span>
              </button>
            )}

            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  title="Exportar conversa em Markdown"
                  className="inline-flex items-center gap-1 rounded-lg p-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Imprimir / Exportar PDF"
                  className="inline-flex items-center gap-1 rounded-lg p-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <Printer className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Limpar histórico da conversa"
                  className="inline-flex items-center gap-1 rounded-lg p-1.5 text-xs text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              title={
                theme === "light" ? "Ativar modo escuro" : "Ativar modo claro"
              }
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main chat area */}
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl">
            {messages.length === 0 ? (
              documents.length === 0 ? (
                /* Empty state: no files yet */
                <div className="flex flex-col items-center justify-center py-12 text-center sm:py-20">
                  <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent)]/12 text-[var(--accent)]">
                    <Sparkles className="h-7 w-7" />
                  </div>
                  <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                    Converse com seus arquivos
                  </h2>
                  <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
                    Envie planilhas <strong>CSV</strong>, documentos{" "}
                    <strong>PDF</strong> ou arquivos <strong>Word (.docx)</strong>.
                    Faça perguntas, cruze dados numéricos com precisão e receba
                    respostas fundamentadas com citação de fonte.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <label
                      className={`relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-950 hover:bg-[var(--accent-hover)] transition-colors ${
                        isUploading ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      <input
                        type="file"
                        accept=".csv,.pdf,.docx,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        multiple
                        disabled={isUploading}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        onChange={(e) => {
                          const selected = Array.from(e.target.files ?? []);
                          e.target.value = "";
                          if (selected.length > 0) {
                            handleUploadFiles(selected);
                          }
                        }}
                      />
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>
                        {isUploading
                          ? uploadStatus ?? "Analisando..."
                          : "Selecionar arquivos"}
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={handleLoadSampleCsv}
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-amber-600 dark:text-amber-400" />
                      ) : (
                        <FileSpreadsheet className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>
                        {isUploading
                          ? "Carregando CSV..."
                          : "Testar com CSV de exemplo"}
                      </span>
                    </button>
                  </div>

                  {uploadError && (
                    <div className="mt-4 max-w-md rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                      {uploadError}
                    </div>
                  )}

                  {/* Supported formats info */}
                  <div className="mt-10 grid w-full max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                      <FileSpreadsheet className="mb-2 h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Planilhas CSV
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        Somas, médias, filtros, rankings e gráficos calculados
                        com precisão sobre os dados reais.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                      <FileText className="mb-2 h-4 w-4 text-rose-600 dark:text-rose-400" />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Arquivos PDF
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        Extração página a página com busca por trechos e
                        citações diretas de cada página.
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                      <FileType className="mb-2 h-4 w-4 text-sky-600 dark:text-sky-400" />
                      <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                        Word (.docx)
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        Leitura estruturada de contratos, relatórios e memos com
                        indicação de seção.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Files loaded, waiting for first question */
                <div className="space-y-6 py-4">
                  <div className="space-y-3">
                    <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
                      Resumo dos arquivos prontos para consulta
                    </h2>
                    <div className="grid gap-3">
                      {activeDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--text-primary)]">
                                  {doc.name}
                                </span>
                                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                                  {doc.type}
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                                {doc.summary}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewDocId(doc.id)}
                              className="shrink-0 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                            >
                              Ver prévia
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {suggestedQuestions.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-xs font-semibold text-[var(--text-muted)]">
                        Sugestões para começar
                      </h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {suggestedQuestions.map((q, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendMessage(q)}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 text-left text-xs font-medium leading-relaxed text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-subtle)]/50 transition-colors cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              /* Messages stream */
              <div className="space-y-6 pb-6">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const isLastAssistant =
                    !isUser && idx === messages.length - 1 && isStreaming;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isUser ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3 ${
                          isUser
                            ? "bg-[var(--accent)] text-white dark:text-slate-950"
                            : "w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                            {msg.content}
                          </p>
                        ) : msg.content ? (
                          <MarkdownMessage content={msg.content} />
                        ) : (
                          <div className="flex items-center gap-2 py-1 text-xs text-[var(--text-muted)]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                            <span>Analisando documentos...</span>
                          </div>
                        )}
                      </div>

                      {!isUser && msg.content && !isLastAssistant && (
                        <div className="no-print mt-1.5 flex items-center gap-2 px-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyMessage(msg.id, msg.content)
                            }
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="no-print shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6"
        >
          <div className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 focus-within:border-[var(--accent)] transition-colors">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                disabled={isStreaming}
                placeholder={
                  activeDocs.length > 0
                    ? "Pergunte algo sobre os arquivos ativos..."
                    : "Envie um arquivo CSV, PDF ou Word para começar..."
                }
                className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:opacity-60"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  title="Interromper resposta"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() || activeDocs.length === 0}
                  title="Enviar pergunta"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white dark:text-slate-950 hover:bg-[var(--accent-hover)] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-center text-[11px] text-[var(--text-muted)]">
              Respostas geradas exclusivamente com base nos arquivos ativos ·
              Gemini API no servidor
            </p>
          </div>
        </form>
      </div>

      {/* Right Preview Panel */}
      {previewDoc && (
        <DocumentPreviewPanel
          document={previewDoc}
          onClose={() => setPreviewDocId(null)}
        />
      )}
    </div>
  );
}
