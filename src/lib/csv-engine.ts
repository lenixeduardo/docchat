import Papa from "papaparse";
import type { CsvColumnStat, CsvData, CsvGroupSummary } from "@/types/docchat";

/**
 * Parses numbers in both US/standard ("1,234.56", "1234.56") and BR/EU ("R$ 1.234,56", "45,8%") formats.
 */
export function parseNumericValue(raw: string | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  let cleaned = String(raw).trim();
  if (!cleaned) return null;

  // Strip common currency symbols, spaces, and percent signs
  cleaned = cleaned.replace(/[R$€£¥%\s]/g, "");
  if (!cleaned || !/^[+-]?[\d.,]+$/.test(cleaned)) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    const parts = cleaned.split(",");
    // If single comma with 1-2 or >3 decimal digits, treat as decimal separator; if 3 digits after comma and multiple commas, thousands
    if (parts.length === 2 && parts[1].length !== 3) {
      cleaned = cleaned.replace(",", ".");
    } else if (parts.length === 2 && parts[0].length <= 3) {
      // Ambiguous like "1,234" vs "1,234" — in PT-BR CSVs with comma decimal, usually decimal if no other separator,
      // but standard CSVs often use comma decimal or dot decimal; parse float safely
      cleaned = cleaned.replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isLikelyDate(val: string): boolean {
  const s = val.trim();
  if (s.length < 6 || s.length > 30) return false;
  if (
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(s)
  ) {
    return true;
  }
  return false;
}

function isLikelyBoolean(val: string): boolean {
  const lower = val.trim().toLowerCase();
  return ["true", "false", "sim", "não", "nao", "yes", "no"].includes(lower);
}

function computeMedian(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function roundNum(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function parseCsvBuffer(text: string): {
  csv: CsvData;
  fullRows: Record<string, string>[];
} {
  // Strip UTF-8 BOM if present
  const cleanText = text.replace(/^\uFEFF/, "").trim();
  if (!cleanText) {
    throw new Error("O arquivo CSV está vazio.");
  }

  const parsed = Papa.parse<Record<string, string>>(cleanText, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(
      `Não foi possível ler o CSV: ${parsed.errors[0]?.message ?? "formato inválido"}.`
    );
  }

  const headers = (parsed.meta.fields ?? []).filter((h) => h.length > 0);
  if (headers.length === 0) {
    throw new Error("O arquivo CSV não possui cabeçalhos de coluna válidos.");
  }

  const fullRows = parsed.data.map((row) => {
    const normalized: Record<string, string> = {};
    for (const h of headers) {
      normalized[h] = row[h] !== undefined && row[h] !== null ? String(row[h]).trim() : "";
    }
    return normalized;
  });

  if (fullRows.length === 0) {
    throw new Error("O arquivo CSV possui cabeçalho, mas nenhuma linha de dados.");
  }

  const columns: CsvColumnStat[] = headers.map((header) => {
    const values: string[] = [];
    let nullCount = 0;
    const freq = new Map<string, number>();

    for (const row of fullRows) {
      const val = row[header] ?? "";
      if (val === "" || val.toLowerCase() === "null" || val.toLowerCase() === "na" || val.toLowerCase() === "n/a") {
        nullCount++;
      } else {
        values.push(val);
        freq.set(val, (freq.get(val) ?? 0) + 1);
      }
    }

    const nonNullCount = values.length;
    const uniqueCount = freq.size;

    // Infer column type
    let numMatches = 0;
    let dateMatches = 0;
    let boolMatches = 0;
    const numericValues: number[] = [];

    for (const v of values) {
      const n = parseNumericValue(v);
      if (n !== null) {
        numMatches++;
        numericValues.push(n);
      }
      if (isLikelyDate(v)) dateMatches++;
      if (isLikelyBoolean(v)) boolMatches++;
    }

    let colType: CsvColumnStat["type"] = "string";
    if (nonNullCount > 0) {
      if (numMatches / nonNullCount >= 0.85) {
        colType = "number";
      } else if (dateMatches / nonNullCount >= 0.85) {
        colType = "date";
      } else if (boolMatches / nonNullCount >= 0.9) {
        colType = "boolean";
      }
    }

    const stat: CsvColumnStat = {
      name: header,
      type: colType,
      nonNullCount,
      nullCount,
      uniqueCount,
    };

    if (colType === "number" && numericValues.length > 0) {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const sum = numericValues.reduce((acc, v) => acc + v, 0);
      stat.min = roundNum(sorted[0]);
      stat.max = roundNum(sorted[sorted.length - 1]);
      stat.sum = roundNum(sum);
      stat.mean = roundNum(sum / numericValues.length);
      stat.median = roundNum(computeMedian(sorted));
    } else {
      stat.topValues = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([value, count]) => ({ value, count }));
    }

    return stat;
  });

  // Compute automatic group-by summaries for top categorical x numeric column pairs
  const categoricalCols = columns
    .filter((c) => c.type === "string" && c.uniqueCount >= 2 && c.uniqueCount <= 30)
    .slice(0, 3);
  const numericCols = columns.filter((c) => c.type === "number").slice(0, 3);

  const groupSummaries: CsvGroupSummary[] = [];
  for (const cat of categoricalCols) {
    for (const num of numericCols) {
      const buckets = new Map<string, number[]>();
      for (const row of fullRows) {
        const key = row[cat.name] || "(vazio)";
        const val = parseNumericValue(row[num.name]);
        if (val !== null) {
          const arr = buckets.get(key) ?? [];
          arr.push(val);
          buckets.set(key, arr);
        }
      }
      const rows = [...buckets.entries()]
        .map(([key, vals]) => {
          const sum = vals.reduce((a, b) => a + b, 0);
          return {
            key,
            count: vals.length,
            sum: roundNum(sum),
            mean: roundNum(sum / vals.length),
            min: roundNum(Math.min(...vals)),
            max: roundNum(Math.max(...vals)),
          };
        })
        .sort((a, b) => b.sum - a.sum)
        .slice(0, 15);

      if (rows.length > 0) {
        groupSummaries.push({
          groupBy: cat.name,
          metric: num.name,
          rows,
        });
      }
    }
  }

  return {
    csv: {
      headers,
      rowCount: fullRows.length,
      columnCount: headers.length,
      columns,
      previewRows: fullRows.slice(0, 100),
      groupSummaries,
    },
    fullRows,
  };
}

/**
 * Builds an exact, structured analytical context for a CSV file tailored to the user's question.
 */
export function buildCsvContextForQuestion(
  docName: string,
  csv: CsvData,
  fullRows: Record<string, string>[] | undefined,
  question: string
): string {
  const rows = fullRows && fullRows.length > 0 ? fullRows : csv.previewRows;
  const lines: string[] = [];

  lines.push(`=== ARQUIVO CSV: ${docName} ===`);
  lines.push(`Total de linhas: ${csv.rowCount} | Total de colunas: ${csv.columnCount}`);
  lines.push(`Colunas: ${csv.headers.join(", ")}`);
  lines.push("");

  lines.push("ESTATÍSTICAS EXATAS POR COLUNA (calculadas sobre todo o conjunto de dados):");
  for (const col of csv.columns) {
    if (col.type === "number") {
      lines.push(
        `- ${col.name} [numérica]: válidos=${col.nonNullCount}, vazios=${col.nullCount}, soma=${col.sum}, média=${col.mean}, mediana=${col.median}, mín=${col.min}, máx=${col.max}`
      );
    } else {
      const tops = (col.topValues ?? [])
        .map((t) => `"${t.value}" (${t.count})`)
        .join(", ");
      lines.push(
        `- ${col.name} [${col.type}]: válidos=${col.nonNullCount}, vazios=${col.nullCount}, únicos=${col.uniqueCount}${tops ? ` | principais valores: ${tops}` : ""}`
      );
    }
  }

  if (csv.groupSummaries.length > 0) {
    lines.push("");
    lines.push("AGRUPAMENTOS EXATOS (Group-By pré-calculados):");
    for (const g of csv.groupSummaries) {
      lines.push(`Agrupado por "${g.groupBy}" — métrica "${g.metric}":`);
      for (const r of g.rows) {
        lines.push(
          `  • ${r.key}: contagem=${r.count}, soma=${r.sum}, média=${r.mean}, mín=${r.min}, máx=${r.max}`
        );
      }
    }
  }

  // Dynamic keyword filtering on the full dataset if question mentions specific cell values
  const qLower = question.toLowerCase();
  const tokens = qLower
    .split(/[^\p{L}\p{N}_-]+/u)
    .filter((t) => t.length >= 3);

  if (tokens.length > 0 && rows.length > 0) {
    const matchedRows = rows.filter((row) => {
      const rowText = Object.values(row).join(" ").toLowerCase();
      return tokens.some((tok) => rowText.includes(tok));
    });

    if (matchedRows.length > 0 && matchedRows.length < rows.length) {
      lines.push("");
      lines.push(
        `FILTRO DINÂMICO RELACIONADO À PERGUNTA (${matchedRows.length} linhas correspondentes de ${rows.length}):`
      );
      const numericCols = csv.columns.filter((c) => c.type === "number");
      for (const col of numericCols) {
        const vals = matchedRows
          .map((r) => parseNumericValue(r[col.name]))
          .filter((v): v is number => v !== null);
        if (vals.length > 0) {
          const sum = roundNum(vals.reduce((a, b) => a + b, 0));
          const mean = roundNum(sum / vals.length);
          lines.push(
            `  • Coluna "${col.name}" nas linhas filtradas: contagem=${vals.length}, soma=${sum}, média=${mean}, mín=${roundNum(Math.min(...vals))}, máx=${roundNum(Math.max(...vals))}`
          );
        }
      }
    }
  }

  // Include raw rows (up to 180 rows directly so model can inspect records & rankings)
  const maxRowsToInclude = Math.min(rows.length, 180);
  lines.push("");
  lines.push(
    `LINHAS DE DADOS (${maxRowsToInclude === rows.length ? `todas as ${rows.length} linhas` : `primeiras ${maxRowsToInclude} de ${rows.length} linhas`}):`
  );
  lines.push(csv.headers.join(" | "));
  for (let i = 0; i < maxRowsToInclude; i++) {
    const r = rows[i];
    lines.push(
      `[Linha ${i + 1}] ${csv.headers.map((h) => r[h] ?? "").join(" | ")}`
    );
  }

  return lines.join("\n");
}
