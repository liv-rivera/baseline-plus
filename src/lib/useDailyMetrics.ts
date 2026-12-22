"use client";

import { useCallback, useEffect, useState } from "react";
import { NO_ANALYSES, type Analyses } from "@/lib/analysis/analyses";
import { SYNCED_EVENT } from "@/lib/deviceSync/syncOnOpen";
import type { Averages, DailyMetrics, DatedCheckIn, DayVitals, ImportedWorkout } from "@/types/metrics";

type MetricsResponse = {
  metrics: DailyMetrics[];
  averages: Averages;
  checkIns: DatedCheckIn[];
  vitals: DayVitals[];
  workouts: ImportedWorkout[];
  analyses: Analyses;
};

const emptyAverages: Averages = {
  steps: 0,
  moveCalories: 0,
  restMinutes: 0,
  breatheMinutes: 0,
};

export function useDailyMetrics() {
  const [metrics, setMetrics] = useState<DailyMetrics[]>([]);
  const [averages, setAverages] = useState<Averages>(emptyAverages);
  const [checkIns, setCheckIns] = useState<DatedCheckIn[]>([]);
  const [vitals, setVitals] = useState<DayVitals[]>([]);
  const [workouts, setWorkouts] = useState<ImportedWorkout[]>([]);
  const [analyses, setAnalyses] = useState<Analyses>(NO_ANALYSES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  /** Reads the records again behind the current screen, for after a check-in is saved. */
  const refreshQuietly = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    const loadMetrics = async () => {
      try {
        const response = await fetch("/api/metrics", { cache: "no-store", signal: controller.signal });
        const payload = await response.json() as MetricsResponse | { error?: string };
        if (!response.ok) {
          throw new Error("error" in payload && payload.error ? payload.error : "Could not load metrics.");
        }

        const data = payload as MetricsResponse;
        setError(null);
        setMetrics(data.metrics);
        setAverages(data.averages);
        setCheckIns(data.checkIns ?? []);
        setVitals(data.vitals ?? []);
        setWorkouts(data.workouts ?? []);
        setAnalyses(data.analyses ?? NO_ANALYSES);
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") {
          return;
        }
        setError(loadError instanceof Error ? loadError.message : "Could not load metrics.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadMetrics();

    return () => controller.abort();
  }, [refreshKey]);

  // A device sync finished: load the new days in place, without the loading state.
  useEffect(() => {
    const reload = () => setRefreshKey((key) => key + 1);
    window.addEventListener(SYNCED_EVENT, reload);
    return () => window.removeEventListener(SYNCED_EVENT, reload);
  }, []);

  return {
    metrics,
    averages,
    checkIns,
    vitals,
    workouts,
    analyses,
    loading,
    error,
    refreshQuietly,
    refresh: () => {
      setLoading(true);
      setError(null);
      setRefreshKey((key) => key + 1);
    },
  };
}