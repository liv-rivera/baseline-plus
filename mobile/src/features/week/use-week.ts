import type { WeekPlan } from '@/lib/types';
import { useCached } from '@/lib/use-cached';

const WEEK_PATH = '/api/week';

/** `part` is what to change, such as `/workouts`. Every answer is the plan from `monday`. */
export const weekPath = (monday: string, part = '') => `${WEEK_PATH}${part}?from=${monday}`;

/** Two weeks of planned workouts, starting on `monday`. */
export const useWeek = (monday: string) => useCached<WeekPlan>(weekPath(monday));
