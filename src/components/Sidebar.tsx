"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Eye,
  FileSpreadsheet,
  FileText,
  FileType,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { Conversation, ParsedDocument } from "@/types/docchat";

interface SidebarProps {
  documents: ParsedDocument[];
  conversations: Conversation[];
  activeConversationId: string;
  previewDocId: string | null;
  isUploading: boolean;
  uploadStatus: string | null;
  uploadError: string | null;
  isOpen: boolean;
  onCloseMobile: () => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onToggleDocument: (id: string) => void;
  onPreviewDocument: (id: string) => void;
  onRemoveDocument: (id: string) => void;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onDismissError: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function Sidebar({
  documents,
  conversations,
  activeConversationId,
  previewDocId,
  isUploading,
  uploadStatus,
  uploadError,
  isOpen,
  onCloseMobile,
  onUploadFiles,
  onToggleDocument,
  onPreviewDocument,
  onRemoveDocument,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
  onDismissError,
}: SidebarProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[296px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white dark:text-slate-950 font-bold text-sm shadow-xs">
              D
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[var(--text-primary)] leading-none">
                DocChat
              </h1>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                CSV · PDF · Word
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onNewConversation}
              title="Nova conversa"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] lg:hidden"
              aria-label="Fechar menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div className="p-3.5 border-b border-[var(--border-subtle)]">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative block cursor-pointer overflow-hidden rounded-xl border-2 border-dashed p-3.5 text-center transition-colors ${
              isDragging
                ? "border-[var(--accent)] bg-teal-500/5"
                : "border-[var(--border-subtle)] hover:border-[var(--accent)]/60 hover:bg-[var(--bg-canvas)]"
            } ${isUploading ? "pointer-events-none opacity-70" : ""}`}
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
                  onUploadFiles(selected);
                }
              }}
            />
            {isUploading ? (
              <div className="flex flex-col items-center gap-1.5 py-1">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
                <span className="text-xs font-medium text-[var(--text-primary)]">
                  {uploadStatus ?? "Processando arquivo..."}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <Upload className="h-4 w-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Enviar arquivos
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Arraste ou clique (.csv, .pdf, .docx · até 15 MB)
                </span>
              </div>
            )}
          </label>

          {uploadError && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 leading-snug">{uploadError}</span>
              <button
                type="button"
                onClick={onDismissError}
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Documents & History scrollable region */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {/* Loaded Documents */}
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Documentos ({documents.length})
              </span>
              {documents.length > 0 && (
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {documents.filter((d) => d.active).length} ativos
                </span>
              )}
            </div>

            {documents.length === 0 ? (
              <p className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2.5 text-xs text-[var(--text-muted)]">
                Nenhum arquivo carregado ainda.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {documents.map((doc) => {
                  const Icon =
                    doc.type === "csv"
                      ? FileSpreadsheet
                      : doc.type === "pdf"
                        ? FileText
                        : FileType;
                  const badgeColor =
                    doc.type === "csv"
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : doc.type === "pdf"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-sky-500/15 text-sky-700 dark:text-sky-300";
                  const isPreviewing = previewDocId === doc.id;

                  return (
                    <li
                      key={doc.id}
                      className={`group rounded-lg border p-2 transition-colors ${
                        doc.active
                          ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
                          : "border-transparent bg-transparent opacity-65 hover:opacity-100"
                      } ${isPreviewing ? "ring-1 ring-[var(--accent)]" : ""}`}
                    >
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleDocument(doc.id)}
                          title={
                            doc.active
                              ? "Desativar deste contexto"
                              : "Ativar neste contexto"
                          }
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            doc.active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white dark:text-slate-950"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                          }`}
                        >
                          {doc.active && <Check className="h-3 w-3 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            <span
                              className="truncate text-xs font-medium text-[var(--text-primary)]"
                              title={doc.name}
                            >
                              {doc.name}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                            <span
                              className={`rounded px-1 py-0.2 font-mono font-semibold uppercase ${badgeColor}`}
                            >
                              {doc.type}
                            </span>
                            <span>
                              {doc.type === "csv"
                                ? `${doc.meta.rowCount} lin · ${doc.meta.columnCount} col`
                                : doc.type === "pdf"
                                  ? `${doc.meta.pageCount} págs`
                                  : `${doc.meta.paragraphCount} parág.`}
                            </span>
                            <span>· {formatBytes(doc.sizeBytes)}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onPreviewDocument(doc.id)}
                            title="Visualizar conteúdo"
                            className={`rounded p-1 transition-colors ${
                              isPreviewing
                                ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                                : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveDocument(doc.id)}
                            title="Remover arquivo"
                            className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Conversation History */}
          <div>
            <div className="mb-2 px-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Histórico de conversas
              </span>
            </div>
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                return (
                  <li
                    key={conv.id}
                    className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      isSelected
                        ? "bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectConversation(conv.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    {conversations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteConversation(conv.id)}
                        title="Excluir conversa"
                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[var(--text-muted)] hover:text-rose-500 transition-opacity"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </aside>
    </>
  );
}
