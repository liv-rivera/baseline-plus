import type { PhoneFiles } from './outbox';

/** The web preview keeps nothing on the device, so a failed save says so, as it always did. */
export const phoneFiles = (_userId: string): PhoneFiles => ({
  readUnsent: () => [],
  writeUnsent: () => {
    throw new Error('Not available in the web preview.');
  },
  readCopy: () => null,
  writeCopy: () => {},
});
