import type { SavedCheckIn } from "./checkIns";

export type QuickAnswer = number | boolean | string | { number: string; unit: string | null } | { range: number } | null;
export type SaveStatus = { state: "idle" | "saving" | "saved" } | { state: "error"; message: string };

const FAILED = "Not saved. Check your connection and try again.";

/**
 * Saves quick check-in taps one after another through /api/check-ins/{date}.
 * Taps made while a save is running are sent together in the next one, so fast tapping
 * never trips the revision check. If the day was edited somewhere else, it reads the new
 * revision once and sends only the tapped fields, leaving the other answers alone.
 */
export class QuickCheckInSaver {
  private pending = new Map<string, QuickAnswer>();
  private running = false;
  /** The revision this saver last saw. It moves with every save. */
  revision: string | undefined;
  /** Fields that have a saved answer, including ones the quick card doesn't show. */
  private answered: Set<string>;

  constructor(
    private date: string,
    saved: SavedCheckIn | null,
    private onStatus: (status: SaveStatus) => void,
    private onSaved: () => void = () => {},
  ) {
    this.revision = saved?.revision;
    this.answered = new Set(Object.keys(saved?.answers ?? {}));
  }

  save(fieldId: string, value: QuickAnswer) {
    this.pending.set(fieldId, value);
    return this.flush();
  }

  /** True while an answer is on its way or still waiting to be sent. */
  get busy() {
    return this.running || this.pending.size > 0;
  }

  /**
   * Forgets answers waiting for questions that were hidden since. The server refuses them,
   * and they would hold up every other answer.
   */
  dropHidden(shown: string[]) {
    for (const id of this.pending.keys()) if (!shown.includes(id)) this.pending.delete(id);
  }

  /** Sends whatever is waiting. Also the "Try again" action after a failure. */
  async flush(): Promise<void> {
    if (this.running || !this.pending.size) return;
    this.running = true;
    this.onStatus({ state: "saving" });
    try {
      while (this.pending.size) {
        const batch = this.pending;
        this.pending = new Map();
        const problem = await this.send(batch).catch(() => FAILED);
        if (problem) {
          // Keep the failed taps, unless the same field was tapped again meanwhile.
          this.pending = new Map([...batch, ...this.pending]);
          this.onStatus({ state: "error", message: problem });
          return;
        }
      }
      this.onStatus({ state: "saved" });
      this.onSaved();
    } finally {
      this.running = false;
    }
  }

  private async send(batch: Map<string, QuickAnswer>, retry = true): Promise<string | null> {
    const left = new Set(this.answered);
    for (const [id, value] of batch) {
      if (value === null || value === "") left.delete(id);
      else left.add(id);
    }
    // The last answer was untapped: a day can't be saved empty, so remove it instead.
    if (!left.size && !this.revision) return null;
    const url = `/api/check-ins/${this.date}`;
    const response = left.size
      ? await fetch(url, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: Object.fromEntries(batch), revision: this.revision }),
        })
      : await fetch(`${url}?revision=${encodeURIComponent(this.revision!)}`, { method: "DELETE" });
    if (response.status === 409 && retry) {
      const latest = await fetch(url, { cache: "no-store" });
      if (!latest.ok) return FAILED;
      const { checkIn } = (await latest.json()) as { checkIn: SavedCheckIn | null };
      this.revision = checkIn?.revision;
      this.answered = new Set(Object.keys(checkIn?.answers ?? {}));
      return this.send(batch, false);
    }
    const body = (await response.json()) as { revision?: string; error?: string };
    if (!response.ok) return body.error ?? FAILED;
    this.revision = body.revision;
    this.answered = left;
    return null;
  }
}
