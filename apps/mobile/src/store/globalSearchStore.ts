import { create } from 'zustand'

type GlobalSearchState = {
  open: boolean
  openSearch: () => void
  closeSearch: () => void
  toggleSearch: () => void
}

export const useGlobalSearchStore = create<GlobalSearchState>((set) => ({
  open: false,
  openSearch: () => set({ open: true }),
  closeSearch: () => set({ open: false }),
  toggleSearch: () => set((s) => ({ open: !s.open })),
}))
