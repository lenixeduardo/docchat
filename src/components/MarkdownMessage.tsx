"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { InlineChart } from "@/components/InlineChart";
import type { ChartPayload } from "@/types/docchat";

function tryParseChart(code: string): ChartPayload | null {
  try {
    const parsed = JSON.parse(code.trim()) as Partial<ChartPayload>;
    if (
      parsed &&
      Array.isArray(parsed.data) &&
      parsed.data.length > 0 &&
      typeof parsed.title === "string"
    ) {
      const cleanData = parsed.data
        .filter(
          (d) =>
            d &&
            typeof d.label === "string" &&
            typeof d.value === "number" &&
            Number.isFinite(d.value)
        )
        .map((d) => ({ label: d.label, value: d.value }));
      if (cleanData.length === 0) return null;
      return {
        type: parsed.type === "line" ? "line" : "bar",
        title: parsed.title,
        unit: typeof parsed.unit === "string" ? parsed.unit : undefined,
        data: cleanData,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Highlights inline source citations like [vendas.csv, Coluna Receita] or [contrato.pdf, Página 2].
 */
function highlightCitations(text: string): React.ReactNode {
  const regex = /(\[[^\[\]\n]{3,90}\.(?:csv|pdf|docx)[^\[\]\n]*\])/gi;
  const parts = text.split(regex);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    if (regex.test(part)) {
      regex.lastIndex = 0;
      return (
        <span
          key={i}
          className="mx-0.5 inline-flex items-center rounded-md bg-teal-600/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-teal-800 dark:bg-teal-400/15 dark:text-teal-300"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}

function renderWithCitations(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (typeof child === "string") {
      return highlightCitations(child);
    }
    return child;
  });
}

export function MarkdownMessage({ content }: { content: string }) {
  return (
    <div className="prose-docchat space-y-3 text-[15px] leading-relaxed text-[var(--text-primary)]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className="leading-relaxed">{renderWithCitations(children)}</p>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed">{renderWithCitations(children)}</li>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>
          ),
          h1: ({ children }) => (
            <h3 className="pt-1 text-base font-bold text-[var(--text-primary)]">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h3 className="pt-1 text-[15px] font-bold text-[var(--text-primary)]">
              {children}
            </h3>
          ),
          h3: ({ children }) => (
            <h4 className="pt-1 text-sm font-semibold text-[var(--text-primary)]">
              {children}
            </h4>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[var(--accent)] bg-[var(--bg-subtle)]/70 py-1.5 pl-3.5 pr-3 text-sm text-[var(--text-secondary)] rounded-r-md">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-semibold">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-[var(--border-subtle)] px-3 py-2 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[var(--border-subtle)]/60 px-3 py-2 font-mono tabular-nums text-[var(--text-primary)]">
              {renderWithCitations(children)}
            </td>
          ),
          code: ({ className, children }) => {
            const match = /language-(\w+)/.exec(className || "");
            const lang = match?.[1];
            const raw = String(children ?? "");

            if (lang === "chart") {
              const chart = tryParseChart(raw);
              if (chart) return <InlineChart payload={chart} />;
              // While streaming incomplete JSON, show subtle chart placeholder
              return (
                <div className="my-3 flex items-center gap-2 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                  Gerando visualização de gráfico...
                </div>
              );
            }

            if (className) {
              return (
                <pre className="my-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs text-[var(--text-primary)]">
                  <code>{raw}</code>
                </pre>
              );
            }

            return (
              <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[13px] text-[var(--text-primary)]">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
