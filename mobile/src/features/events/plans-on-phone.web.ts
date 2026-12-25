/** The web preview keeps nothing on the device. */
export const plansOnPhone = {
  read: (_userId: string): string | null => null,
  write: (_userId: string, _text: string | null) => {},
};
