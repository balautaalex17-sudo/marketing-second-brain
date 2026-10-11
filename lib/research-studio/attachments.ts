import { uid, type SourceReference } from "./model";

export const MAX_ATTACHMENT_BYTES = 10_000_000;
export const FILE_DATABASE = "second-brain-studio-files";
const textFile = (file: File) => /\.(txt|md|csv|json)$/i.test(file.name);

function openFiles(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(Error("File storage is unavailable. Try a browser that allows local storage."));
      return;
    }
    const request = indexedDB.open(FILE_DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("files");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        Error("The file could not be saved in this browser. Try again or choose a smaller file."),
      );
    request.onblocked = () =>
      reject(Error("File storage is busy in another tab. Close that tab and try again."));
  });
}

/** File bytes are immutable; replacing a source creates another key for its revision. */
export async function prepareAttachments(files: File[]): Promise<SourceReference[]> {
  if (!files.length || files.length > 5)
    throw Error("Choose between one and five files at a time.");
  for (const file of files) {
    if (file.size > MAX_ATTACHMENT_BYTES)
      throw Error(`${file.name} is larger than 10 MB. Choose a smaller file.`);
    if (!/\.(txt|md|csv|json|pdf|doc|docx|png|jpe?g|webp)$/i.test(file.name))
      throw Error(
        `${file.name} is not supported. Choose a text file, PDF, Word document or image.`,
      );
  }
  const sources: SourceReference[] = [];
  for (const file of files) {
    const raw = textFile(file) ? await file.text() : "";
    const content = raw.slice(0, 100000);
    sources.push({
      id: uid(),
      fileKey: uid(),
      title: file.name,
      kind: "Document",
      stage: "Assigned",
      url: "",
      type: file.type || "Document",
      publishedAt: "",
      retrievedAt: "",
      freshness: "Not checked",
      access: "User supplied",
      excerpt: content.slice(0, 1000),
      size: file.size,
      content,
      limitations: textFile(file)
        ? `User-supplied text. It has not been evaluated as evidence.${raw.length > 100000 ? " The saved text preview is limited to 100,000 characters; the original file is retained." : ""}`
        : "Original file retained in this browser. Its contents have not been extracted or evaluated as evidence.",
    });
  }
  const database = await openFiles();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("files", "readwrite");
      sources.forEach((source, index) =>
        transaction.objectStore("files").put(files[index], source.fileKey!),
      );
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () =>
        reject(
          Error(
            "The files could not be saved. Free some browser storage or attach a smaller file.",
          ),
        );
    });
  } finally {
    database.close();
  }
  return sources;
}

export async function readAttachment(key: string): Promise<Blob | null> {
  const database = await openFiles();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const request = database.transaction("files", "readonly").objectStore("files").get(key);
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
      request.onerror = () =>
        reject(Error("The attached file could not be read. Try again or replace it."));
    });
  } finally {
    database.close();
  }
}
