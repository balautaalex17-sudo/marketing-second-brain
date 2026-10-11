"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { StudioStore } from "@/lib/research-studio/store";
import { STORAGE_KEY } from "@/lib/research-studio/model";
const Context = createContext<StudioStore | null>(null);
export function StudioProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new StudioStore());
  useEffect(() => {
    try {
      store.hydrate(window.localStorage);
      store.initializeOverview();
    } catch {
      store.hydrate({
        getItem() {
          throw Error("Browser storage is unavailable.");
        },
      } as unknown as Storage);
    }
    const listener = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) store.externalChange(event.newValue);
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useStudio() {
  const store = useContext(Context);
  if (!store) throw Error("Studio provider is missing.");
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const item = state.workspace.investigations.find((i) => i.id === state.workspace.activeId);
  return { ...state, store, item };
}
export function downloadJson(value: unknown, name = "second-brain-research.json") {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
