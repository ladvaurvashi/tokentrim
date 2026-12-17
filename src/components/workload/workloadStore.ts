"use client";

import { useSyncExternalStore } from "react";
import { emptyDraft, type DraftLine } from "@/lib/workload/draft";
import { STORAGE_KEY, parseSavedForm, serializeForm, type SavedForm } from "@/lib/workload/storage";

/**
 * Form state as a tiny external store backed by localStorage.
 * useSyncExternalStore renders the fixed INITIAL state on the server and during
 * hydration, then switches to the saved state, so there's no hydration mismatch.
 */

const INITIAL: SavedForm = {
  version: 1,
  intakeText: "",
  lines: [{ ...emptyDraft(0), id: "line-1" }],
};

let state: SavedForm | null = null;
const listeners = new Set<() => void>();

function read(): SavedForm {
  if (state === null) {
    let saved: SavedForm | null = null;
    try {
      saved = parseSavedForm(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      // Storage blocked (private mode, disabled cookies): work in memory only.
    }
    state = saved && saved.lines.length > 0 ? saved : INITIAL;
  }
  return state;
}

function write(next: SavedForm) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeForm(next));
  } catch {
    // Quota exceeded or storage blocked: keep going in memory.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useWorkloadForm() {
  const form = useSyncExternalStore(subscribe, read, () => INITIAL);

  return {
    form,
    setIntakeText: (intakeText: string) => write({ ...read(), intakeText }),
    setLines: (update: (lines: DraftLine[]) => DraftLine[]) => {
      const current = read();
      write({ ...current, lines: update(current.lines) });
    },
  };
}
