import type { CheckInField, CheckInQuestions } from '../../lib/types.ts';

/** What a change answers with: the new questions and a line saying what happened. */
export type Changed = CheckInQuestions & { message: string };

/** A new name, new descriptions, or a daily goal (null for none) with the unit it was typed in. */
export type QuestionEdits = { label?: string; scoreLabels?: string[]; goal?: number | null; unit?: string };

/** The calls the editor makes. A failed call throws. */
export type QuestionsApi = {
  read: () => Promise<CheckInQuestions>;
  order: (ids: string[]) => Promise<Changed>;
  setHidden: (id: string, hidden: boolean) => Promise<Changed>;
  edit: (id: string, changes: QuestionEdits) => Promise<Changed>;
  countAnswers: (id: string) => Promise<number>;
  remove: (id: string) => Promise<Changed>;
  add: (question: { label: string; kind: CheckInField['kind']; unit: string | null }) => Promise<Changed>;
  addSet: (id: string) => Promise<Changed>;
};

export type EditorState = {
  questions: CheckInQuestions | null;
  /** A change other than a move is being saved, so the buttons wait. */
  busy: boolean;
  notice: { ok: boolean; text: string } | null;
};

/**
 * Changes to the check-in's questions. Moving one up or down shows straight away and is
 * saved behind it, with quick taps going together. Everything else waits for the server.
 * After a failure the list goes back to what the server has.
 */
export class QuestionsEditor {
  state: EditorState = { questions: null, busy: false, notice: null };
  /** An order that isn't on its way yet. */
  private waiting: string[] | null = null;
  private ordering: Promise<boolean> | null = null;
  private loads = 0;
  private readonly calls: QuestionsApi;
  private readonly onState: (state: EditorState) => void;
  private readonly describe: (error: unknown) => string;

  constructor(calls: QuestionsApi, onState: (state: EditorState) => void, describe: (error: unknown) => string) {
    this.calls = calls;
    this.onState = onState;
    this.describe = describe;
  }

  /** Reads the questions again, unless a change made here is still being saved. */
  async load(): Promise<void> {
    if (this.unsaved) return;
    const load = ++this.loads;
    try {
      const questions = await this.calls.read();
      // A change made meanwhile is newer than this answer.
      if (load === this.loads && !this.unsaved) this.set({ questions, ...(this.state.questions ? {} : { notice: null }) });
    } catch (error) {
      if (load === this.loads) this.set({ notice: { ok: false, text: this.describe(error) } });
    }
  }

  move(id: string, by: 1 | -1): Promise<boolean> {
    const { questions, busy } = this.state;
    const from = questions?.fields.findIndex((field) => field.id === id) ?? -1;
    if (!questions || busy || from < 0 || !questions.fields[from + by]) return Promise.resolve(false);
    this.loads++;
    const fields = [...questions.fields];
    [fields[from], fields[from + by]] = [fields[from + by], fields[from]];
    this.waiting = fields.map((field) => field.id);
    this.set({ questions: { ...questions, fields }, notice: null });
    return this.saveOrder();
  }

  /** Takes the message away, unless a newer one has replaced it. */
  dismiss(notice: EditorState['notice']) {
    if (this.state.notice === notice) this.set({ notice: null });
  }

  setHidden = (id: string, hidden: boolean) => this.change(() => this.calls.setHidden(id, hidden));
  edit = (id: string, changes: QuestionEdits) => this.change(() => this.calls.edit(id, changes));
  remove = (id: string) => this.change(() => this.calls.remove(id));
  add = (question: Parameters<QuestionsApi['add']>[0]) => this.change(() => this.calls.add(question));
  addSet = (id: string) => this.change(() => this.calls.addSet(id));

  /** How many days would lose an answer if the question were deleted, or null when that can't be read. */
  async countAnswers(id: string): Promise<number | null> {
    this.set({ notice: null });
    try {
      return await this.calls.countAnswers(id);
    } catch (error) {
      this.set({ notice: { ok: false, text: this.describe(error) } });
      return null;
    }
  }

  private get unsaved() {
    return this.state.busy || this.ordering !== null;
  }

  private saveOrder(): Promise<boolean> {
    this.ordering ??= this.sendOrders().finally(() => {
      this.ordering = null;
    });
    return this.ordering;
  }

  private async sendOrders(): Promise<boolean> {
    try {
      while (this.waiting) {
        const order = this.waiting;
        this.waiting = null;
        const { message: _, ...questions } = await this.calls.order(order);
        // Moved again since: the list on screen is ahead of this answer.
        if (!this.waiting) this.set({ questions });
      }
      return true;
    } catch (error) {
      this.waiting = null;
      await this.recover(error);
      return false;
    }
  }

  /** True once it's saved. */
  private async change(call: () => Promise<Changed>): Promise<boolean> {
    if (this.state.busy) return false;
    this.loads++;
    this.set({ busy: true, notice: null });
    try {
      // The order goes first: it has to name exactly the questions the server has now.
      if (this.ordering && !(await this.ordering)) {
        this.set({ busy: false });
        return false;
      }
      const { message, ...questions } = await call();
      this.set({ questions, busy: false, notice: { ok: true, text: message } });
      return true;
    } catch (error) {
      await this.recover(error);
      this.set({ busy: false });
      return false;
    }
  }

  private async recover(error: unknown) {
    this.set({ notice: { ok: false, text: this.describe(error) } });
    const questions = await this.calls.read().catch(() => null);
    if (questions) this.set({ questions });
  }

  private set(change: Partial<EditorState>) {
    this.state = { ...this.state, ...change };
    this.onState(this.state);
  }
}
