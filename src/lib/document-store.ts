import type { DocumentChunk, ParsedDocument } from "@/types/docchat";

export interface StoredDocumentPayload {
  doc: ParsedDocument;
  fullCsvRows?: Record<string, string>[];
  fullChunks?: DocumentChunk[];
}

const globalForDocStore = globalThis as unknown as {
  __docChatStore?: Map<string, StoredDocumentPayload>;
};

if (!globalForDocStore.__docChatStore) {
  globalForDocStore.__docChatStore = new Map<string, StoredDocumentPayload>();
}

export const documentStore = globalForDocStore.__docChatStore;

export function saveStoredDocument(payload: StoredDocumentPayload): void {
  // Keep memory bounded (max 40 documents in server memory)
  if (documentStore.size >= 40) {
    const oldestKey = documentStore.keys().next().value;
    if (oldestKey) {
      documentStore.delete(oldestKey);
    }
  }
  documentStore.set(payload.doc.id, payload);
}

export function getStoredDocument(id: string): StoredDocumentPayload | undefined {
  return documentStore.get(id);
}

export function deleteStoredDocument(id: string): void {
  documentStore.delete(id);
}
