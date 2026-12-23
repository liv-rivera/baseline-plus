import { useCallback, useState } from 'react';

import { api, errorMessage } from '@/lib/api';
import type { CheckInQuestions } from '@/lib/types';
import { useLoadOnShow } from '@/lib/use-load-on-show';

import { QuestionsEditor, type Changed, type EditorState, type QuestionsApi } from './editor';

const FIELDS = '/api/check-ins/fields';

const calls: QuestionsApi = {
  read: () => api<CheckInQuestions>(FIELDS),
  order: (order) => api<Changed>(FIELDS, { method: 'PUT', body: { order } }),
  setHidden: (id, hidden) => api<Changed>(`${FIELDS}/${id}`, { method: 'PUT', body: { hidden } }),
  edit: (id, changes) => api<Changed>(`${FIELDS}/${id}`, { method: 'PUT', body: changes }),
  countAnswers: async (id) => (await api<{ answerDays: number }>(`${FIELDS}/${id}`)).answerDays,
  remove: (id) => api<Changed>(`${FIELDS}/${id}`, { method: 'DELETE' }),
  add: (question) => api<Changed>(FIELDS, { method: 'POST', body: question }),
  addSet: (id) => api<Changed>('/api/check-ins/starter-sets', { method: 'POST', body: { id } }),
};

/** The check-in's questions and the changes that can be made to them. */
export function useQuestions() {
  const [state, setState] = useState<EditorState>({ questions: null, busy: false, notice: null });
  const [editor] = useState(() => new QuestionsEditor(calls, setState, errorMessage));
  const load = useCallback(() => editor.load(), [editor]);
  useLoadOnShow(load);
  return { ...state, editor };
}
