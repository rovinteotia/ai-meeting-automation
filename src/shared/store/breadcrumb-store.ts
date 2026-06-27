import { create } from 'zustand';

interface BreadcrumbStore {
  overrides: Record<string, string>;
  setOverride: (path: string, label: string) => void;
  removeOverride: (path: string) => void;
}

export const useBreadcrumbStore = create<BreadcrumbStore>((set) => ({
  overrides: {},
  setOverride: (path, label) =>
    set((state) => ({
      overrides: { ...state.overrides, [path]: label },
    })),
  removeOverride: (path) =>
    set((state) => {
      const newOverrides = { ...state.overrides };
      delete newOverrides[path];
      return { overrides: newOverrides };
    }),
}));
