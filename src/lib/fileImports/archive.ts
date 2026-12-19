import { Unzip, UnzipInflate, UnzipPassThrough } from "fflate";
import { ExportFileError, type ArchiveText } from "./types";

// Reads the files an importer needs out of an export: a zip (streamed, so a
// several-gigabyte Garmin export never sits in memory whole), the unzipped
// folder, or a few loose files. Everything happens in the browser.

const YIELD_EVERY_BYTES = 8 * 1024 * 1024;
/** Any single file we keep is a daily summary list; nothing we read comes close to this. */
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export type PathFilter = (path: string) => boolean;

async function isZip(file: Blob) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
}

const joinChunks = (chunks: Uint8Array[], size: number) => {
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
};

const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");

/** Streams a zip and returns the text of every entry the filter wants. */
export async function readZip(file: Blob, wanted: PathFilter, onProgress?: (fraction: number) => void): Promise<ArchiveText[]> {
  const found: ArchiveText[] = [];
  let failure: Error | null = null;
  const unzip = new Unzip();
  unzip.register(UnzipInflate);
  unzip.register(UnzipPassThrough);
  unzip.onfile = (entry) => {
    // macOS adds __MACOSX/._name copies that hold no data.
    if (/(^|\/)(__MACOSX\/|\._)/.test(entry.name) || !wanted(entry.name)) return;
    const chunks: Uint8Array[] = [];
    let size = 0;
    entry.ondata = (error, data, final) => {
      if (error) {
        failure = error;
        return;
      }
      size += data.byteLength;
      if (size > MAX_FILE_BYTES) {
        failure = new ExportFileError(`${entry.name} is larger than expected, so it was left out.`);
        return;
      }
      chunks.push(data);
      if (final) found.push({ path: entry.name, text: decode(joinChunks(chunks, size)) });
    };
    entry.start();
  };

  const reader = file.stream().getReader();
  let bytesRead = 0;
  let sinceYield = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytesRead += value.byteLength;
      sinceYield += value.byteLength;
      unzip.push(value, false);
      if (failure) throw failure;
      if (sinceYield >= YIELD_EVERY_BYTES) {
        sinceYield = 0;
        onProgress?.(file.size ? bytesRead / file.size : 0);
        await nextTask();
      }
    }
    unzip.push(new Uint8Array(0), true);
    if (failure) throw failure;
  } catch (error) {
    if (error instanceof ExportFileError) throw error;
    throw new ExportFileError("This zip file couldn't be read. Try downloading the export again.");
  } finally {
    reader.releaseLock();
  }
  onProgress?.(1);
  return found;
}

/** A file plus where it sat inside the folder that was picked or dropped. */
export type PickedFile = { file: File; path: string };

/**
 * Reads what the person picked: one zip, or loose files and folders. Zips found
 * among loose files are opened too, so dropping a folder that holds the export
 * zip works.
 */
export async function readPicked(
  picked: PickedFile[],
  wanted: PathFilter,
  onProgress?: (fraction: number) => void,
): Promise<ArchiveText[]> {
  const found: ArchiveText[] = [];
  const zips: PickedFile[] = [];
  for (const item of picked) {
    // A zip near the top is the export itself. Deeper ones (Garmin's UploadedFiles_*.zip
    // of raw recordings) are never needed.
    const isTopZip = /\.zip$/i.test(item.path) && item.path.split("/").length <= 2;
    if (isTopZip || (picked.length === 1 && (await isZip(item.file)))) zips.push(item);
    else if (wanted(item.path)) {
      if (item.file.size > MAX_FILE_BYTES) continue;
      found.push({ path: item.path, text: decode(new Uint8Array(await item.file.arrayBuffer())) });
    }
  }
  // Only open zips when the loose files didn't already have what we need.
  if (!found.length) {
    const total = zips.reduce((sum, zip) => sum + zip.file.size, 0) || 1;
    let done = 0;
    for (const zip of zips) {
      const offset = done;
      found.push(...(await readZip(zip.file, wanted, (fraction) => onProgress?.((offset + fraction * zip.file.size) / total))));
      done += zip.file.size;
    }
  }
  onProgress?.(1);
  return found;
}

export const fromFileList = (files: FileList | File[]): PickedFile[] =>
  Array.from(files).map((file) => ({ file, path: file.webkitRelativePath || file.name }));

type Entry = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (resolve: (file: File) => void, reject: (error: unknown) => void) => void;
  createReader?: () => { readEntries: (resolve: (entries: Entry[]) => void, reject: (error: unknown) => void) => void };
};

async function walk(entry: Entry, keep: PathFilter, depth: number): Promise<PickedFile[]> {
  const path = entry.fullPath.replace(/^\//, "");
  if (entry.isFile && entry.file) {
    if (!keep(path)) return [];
    const file = await new Promise<File>((resolve, reject) => entry.file!(resolve, reject));
    return [{ file, path }];
  }
  if (!entry.isDirectory || !entry.createReader || depth > 6) return [];
  const reader = entry.createReader();
  const children: Entry[] = [];
  while (true) {
    const batch = await new Promise<Entry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) break;
    children.push(...batch);
  }
  return (await Promise.all(children.map((child) => walk(child, keep, depth + 1)))).flat();
}

/** Works out what was dropped: files, folders, or a zip. Only files the filter wants (and zips) are kept. */
export async function pickedFromDrop(dataTransfer: DataTransfer, wanted: PathFilter): Promise<PickedFile[]> {
  const entries = Array.from(dataTransfer.items ?? [])
    .map((item) => (item.kind === "file" && "webkitGetAsEntry" in item ? (item.webkitGetAsEntry() as Entry | null) : null))
    .filter((entry): entry is Entry => entry !== null);
  const keep: PathFilter = (path) => /\.zip$/i.test(path) || wanted(path);
  if (entries.length) return (await Promise.all(entries.map((entry) => walk(entry, keep, 0)))).flat();
  return fromFileList(dataTransfer.files ?? []);
}
