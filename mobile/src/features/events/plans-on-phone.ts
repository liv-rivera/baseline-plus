import { File, Paths } from 'expo-file-system';

const fileFor = (userId: string) =>
  new File(Paths.document, `event-plans.${userId.replace(/[^\w.-]/g, '_')}.json`);

/**
 * The last copy of someone's plans, because a start line is where a phone is least likely to have
 * a signal. It goes when they log out, delete their data or delete the account. Reading and writing
 * never throw: without the copy, the plans still load from the server.
 */
export const plansOnPhone = {
  read(userId: string): string | null {
    try {
      const file = fileFor(userId);
      return file.exists ? file.textSync() : null;
    } catch {
      return null;
    }
  },
  write(userId: string, text: string | null) {
    try {
      const file = fileFor(userId);
      if (text !== null) file.write(text);
      else if (file.exists) file.delete();
    } catch {
      // Nothing to do: see above.
    }
  },
};
