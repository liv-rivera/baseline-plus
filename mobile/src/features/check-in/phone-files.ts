import { File, Paths } from 'expo-file-system';

import type { PhoneFiles } from './outbox';

const nameFor = (userId: string) => userId.replace(/[^\w.-]/g, '_');

const read = (file: File) => {
  try {
    return file.exists ? file.textSync() : null;
  } catch {
    return null;
  }
};

const remove = (file: File) => {
  if (file.exists) file.delete();
};

/**
 * Where check-ins live on the phone, one set per account. Unsent answers go in the app's
 * documents, which iOS never clears. The copy of the questions and recent days is only there
 * to show the form without a connection, so it goes in the cache.
 */
export function phoneFiles(userId: string): PhoneFiles {
  const unsent = () => new File(Paths.document, `check-ins-unsent.${nameFor(userId)}.json`);
  const next = () => new File(Paths.document, `check-ins-unsent.${nameFor(userId)}.next.json`);
  const copy = () => new File(Paths.cache, `check-ins-copy.${nameFor(userId)}.json`);
  return {
    // A write goes to a second file that then takes the first one's place, so closing the
    // app halfway leaves one of the two whole.
    readUnsent: () => [read(next()), read(unsent())],
    writeUnsent: (text) => {
      if (text === null) {
        remove(unsent());
        remove(next());
        return;
      }
      const file = next();
      file.write(text);
      file.moveSync(unsent(), { overwrite: true });
    },
    readCopy: () => read(copy()),
    writeCopy: (text) => (text === null ? remove(copy()) : copy().write(text)),
  };
}
