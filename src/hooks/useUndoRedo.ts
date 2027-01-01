import { useCallback, useEffect, useRef, useState } from 'react';
import type { Trip } from '../types/travel';

export const MAX_UNDO_STEPS = 30;

export interface UndoEntry {
  trip: Trip;
  label: string;
  ts: number;
}

export interface UndoStackState {
  past: UndoEntry[];
  future: UndoEntry[];
}

export function cloneTripForHistory(trip: Trip): Trip {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(trip);
    } catch {
      // Fall back to JSON clone
    }
  }
  return JSON.parse(JSON.stringify(trip)) as Trip;
}

export function pushUndoEntry(
  stack: UndoStackState,
  prevTrip: Trip,
  label = '',
  maxSteps = MAX_UNDO_STEPS,
): UndoStackState {
  const nextPast = [
    ...stack.past,
    {
      trip: cloneTripForHistory(prevTrip),
      label,
      ts: Date.now(),
    },
  ];
  const trimmedPast = nextPast.length > maxSteps ? nextPast.slice(nextPast.length - maxSteps) : nextPast;
  return {
    past: trimmedPast,
    future: [],
  };
}

export function popUndoEntry(
  stack: UndoStackState,
  currentTrip: Trip,
  maxSteps = MAX_UNDO_STEPS,
): { stack: UndoStackState; restored: UndoEntry } | null {
  if (stack.past.length === 0) return null;
  const restored = stack.past[stack.past.length - 1];
  const nextPast = stack.past.slice(0, -1);
  const nextFuture = [
    ...stack.future,
    {
      trip: cloneTripForHistory(currentTrip),
      label: restored.label,
      ts: Date.now(),
    },
  ];
  return {
    stack: {
      past: nextPast,
      future: nextFuture.length > maxSteps ? nextFuture.slice(nextFuture.length - maxSteps) : nextFuture,
    },
    restored,
  };
}

export function popRedoEntry(
  stack: UndoStackState,
  currentTrip: Trip,
  maxSteps = MAX_UNDO_STEPS,
): { stack: UndoStackState; restored: UndoEntry } | null {
  if (stack.future.length === 0) return null;
  const restored = stack.future[stack.future.length - 1];
  const nextFuture = stack.future.slice(0, -1);
  const nextPast = [
    ...stack.past,
    {
      trip: cloneTripForHistory(currentTrip),
      label: restored.label,
      ts: Date.now(),
    },
  ];
  return {
    stack: {
      past: nextPast.length > maxSteps ? nextPast.slice(nextPast.length - maxSteps) : nextPast,
      future: nextFuture,
    },
    restored,
  };
}

export interface UseUndoRedoReturn {
  recordUndoPoint: (prevTrip: Trip, label?: string) => void;
  consumeUndo: (currentTrip: Trip) => UndoEntry | null;
  consumeRedo: (currentTrip: Trip) => UndoEntry | null;
  clearHistory: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
}

export function useUndoRedo(activeTripId: string | undefined): UseUndoRedoReturn {
  const stackRef = useRef<UndoStackState>({ past: [], future: [] });
  const [counts, setCounts] = useState({ undo: 0, redo: 0 });

  const syncCounts = useCallback(() => {
    setCounts({
      undo: stackRef.current.past.length,
      redo: stackRef.current.future.length,
    });
  }, []);

  const clearHistory = useCallback(() => {
    stackRef.current = { past: [], future: [] };
    syncCounts();
  }, [syncCounts]);

  useEffect(() => {
    clearHistory();
  }, [activeTripId, clearHistory]);

  const recordUndoPoint = useCallback(
    (prevTrip: Trip, label = '') => {
      stackRef.current = pushUndoEntry(stackRef.current, prevTrip, label);
      syncCounts();
    },
    [syncCounts],
  );

  const consumeUndo = useCallback(
    (currentTrip: Trip): UndoEntry | null => {
      const res = popUndoEntry(stackRef.current, currentTrip);
      if (!res) return null;
      stackRef.current = res.stack;
      syncCounts();
      return res.restored;
    },
    [syncCounts],
  );

  const consumeRedo = useCallback(
    (currentTrip: Trip): UndoEntry | null => {
      const res = popRedoEntry(stackRef.current, currentTrip);
      if (!res) return null;
      stackRef.current = res.stack;
      syncCounts();
      return res.restored;
    },
    [syncCounts],
  );

  return {
    recordUndoPoint,
    consumeUndo,
    consumeRedo,
    clearHistory,
    canUndo: counts.undo > 0,
    canRedo: counts.redo > 0,
    undoCount: counts.undo,
    redoCount: counts.redo,
  };
}
