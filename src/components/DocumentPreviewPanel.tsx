"use client";

import { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  FileType,
  Search,
  X,
} from "lucide-react";
import type { ParsedDocument } from "@/types/docchat";

interface DocumentPreviewPanelProps {
  document: ParsedDocument | null;
  onClose: () => void;
}

export function DocumentPreviewPanel({
  document,
  onClose,
}: DocumentPreviewPanelProps) {
  const [search, setSearch] = useState("");

  const filteredRows = useMemo(() => {
    if (!document?.csv) return [];
    const q = search.trim().toLowerCase();
    if (!q) return document.csv.previewRows;
    return document.csv.previewRows.filter((row) =>
      Object.values(row).some((val) => val.toLowerCase().includes(q))
    );
  }, [document, search]);

  const filteredChunks = useMemo(() => {
    if (!document?.chunks) return [];
    const q = search.trim().toLowerCase();
    if (!q) return document.chunks;
    return document.chunks.filter(
      (c) =>
        c.content.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q)
    );
  }, [document, search]);

  if (!document) return null;

  const Icon =
    document.type === "csv"
      ? FileSpreadsheet
      : document.type === "pdf"
        ? FileText
        : FileType;

  return (
    <section
      aria-label="Visualização do documento"
      className="no-print flex h-full w-full flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:w-[440px] xl:w-[500px] shrink-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--accent)]">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {document.name}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {document.type === "csv"
                ? `${document.meta.rowCount ?? 0} linhas · ${document.meta.columnCount ?? 0} colunas`
                : document.type === "pdf"
                  ? `${document.meta.pageCount ?? 0} páginas · ${document.meta.wordCount ?? 0} palavras`
                  : `${document.meta.paragraphCount ?? 0} parágrafos · ${document.meta.wordCount ?? 0} palavras`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Fechar visualização"
          className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Summary & Search */}
      <div className="space-y-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {document.summary}
        </p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              document.type === "csv"
                ? "Filtrar linhas na prévia..."
                : "Buscar no texto extraído..."
            }
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto p-4">
        {document.type === "csv" && document.csv ? (
          <div className="space-y-4">
            {/* Column types & quick stats */}
            <div>
              <h3 className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                Estrutura das colunas
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {document.csv.columns.map((col) => (
                  <div
                    key={col.name}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px]"
                    title={
                      col.type === "number"
                        ? `Soma: ${col.sum} | Média: ${col.mean} | Mín: ${col.min} | Máx: ${col.max}`
                        : `Únicos: ${col.uniqueCount}`
                    }
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {col.name}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      {col.type}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Table preview */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Prévia dos dados
                </span>
                <span className="font-mono text-[11px]">
                  {filteredRows.length} de {document.csv.rowCount} linhas
                </span>
              </div>
              <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                    <tr>
                      <th className="border-b border-[var(--border-subtle)] px-2.5 py-2 font-mono text-[10px] text-[var(--text-muted)]">
                        #
                      </th>
                      {document.csv.headers.map((h) => (
                        <th
                          key={h}
                          className="border-b border-[var(--border-subtle)] px-2.5 py-2 font-semibold whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]/60">
                    {filteredRows.slice(0, 80).map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[var(--bg-subtle)]/50 transition-colors"
                      >
                        <td className="px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                          {idx + 1}
                        </td>
                        {document.csv!.headers.map((h) => (
                          <td
                            key={h}
                            className="max-w-[180px] truncate px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[var(--text-primary)]"
                            title={row[h]}
                          >
                            {row[h] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredRows.length === 0 && (
                  <p className="p-4 text-center text-xs text-[var(--text-muted)]">
                    Nenhuma linha encontrada para &ldquo;{search}&rdquo;.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredChunks.map((chunk) => (
              <article
                key={chunk.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="mb-1.5 font-mono text-[11px] font-medium text-[var(--accent)]">
                  {chunk.label}
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-primary)]">
                  {chunk.content}
                </p>
              </article>
            ))}
            {filteredChunks.length === 0 && (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Nenhum trecho encontrado para &ldquo;{search}&rdquo;.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
