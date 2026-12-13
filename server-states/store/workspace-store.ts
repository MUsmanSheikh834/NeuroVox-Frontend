import { create } from "zustand";
import type { MriModality } from "../services/neurovox";

export type TumorRegionKey = "wt" | "tc" | "et";
export type SlicePlane = "axial" | "coronal" | "sagittal";
export type ViewSource = "original" | "codec";

export interface OverlayLayerState {
  visible: boolean;
  opacity: number;
}

export interface WorkspaceState {
  activeCaseId: string;
  activeCaseCohort: string;
  activeModality: MriModality;
  viewSource: ViewSource;
  sideBySide: boolean;
  meshOpacity: number;
  uploadModalOpen: boolean;
  overlays: Record<TumorRegionKey, OverlayLayerState>;
  slicePositions: Record<SlicePlane, number>;
  setActiveCase: (caseId: string, cohort: string) => void;
  setActiveModality: (modality: MriModality) => void;
  setViewSource: (source: ViewSource) => void;
  setSideBySide: (enabled: boolean) => void;
  setMeshOpacity: (opacity: number) => void;
  setUploadModalOpen: (open: boolean) => void;
  toggleOverlay: (region: TumorRegionKey) => void;
  setOverlayOpacity: (region: TumorRegionKey, opacity: number) => void;
  setSlicePosition: (plane: SlicePlane, normalizedPos: number) => void;
  resetWorkspace: () => void;
}

const INITIAL_STATE = {
  activeCaseId: "BraTS21_00421",
  activeCaseCohort: "Real Cohort",
  activeModality: "T1ce" as MriModality,
  viewSource: "original" as ViewSource,
  sideBySide: false,
  meshOpacity: 45,
  uploadModalOpen: false,
  overlays: {
    wt: { visible: true, opacity: 65 },
    tc: { visible: true, opacity: 80 },
    et: { visible: true, opacity: 90 },
  },
  slicePositions: {
    axial: 0.5,
    coronal: 0.47,
    sagittal: 0.39,
  },
};

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  ...INITIAL_STATE,

  setActiveCase: (caseId, cohort) => set({ activeCaseId: caseId, activeCaseCohort: cohort }),
  setActiveModality: (modality) => set({ activeModality: modality }),
  setViewSource: (source) => set({ viewSource: source }),
  setSideBySide: (enabled) => set({ sideBySide: enabled }),
  setMeshOpacity: (opacity) => set({ meshOpacity: Math.max(10, Math.min(100, opacity)) }),
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),

  toggleOverlay: (region) =>
    set((state) => ({
      overlays: {
        ...state.overlays,
        [region]: {
          ...state.overlays[region],
          visible: !state.overlays[region].visible,
        },
      },
    })),

  setOverlayOpacity: (region, opacity) =>
    set((state) => ({
      overlays: {
        ...state.overlays,
        [region]: {
          ...state.overlays[region],
          opacity: Math.max(0, Math.min(100, opacity)),
        },
      },
    })),

  setSlicePosition: (plane, normalizedPos) =>
    set((state) => ({
      slicePositions: {
        ...state.slicePositions,
        [plane]: Math.max(0, Math.min(1, normalizedPos)),
      },
    })),

  resetWorkspace: () => set({ ...INITIAL_STATE }),
}));

// Narrow selectors per CLAUDE.md
export const useActiveCaseId = () => useWorkspaceStore((s) => s.activeCaseId);
export const useActiveCaseCohort = () => useWorkspaceStore((s) => s.activeCaseCohort);
export const useActiveModality = () => useWorkspaceStore((s) => s.activeModality);
export const useViewSource = () => useWorkspaceStore((s) => s.viewSource);
export const useSideBySide = () => useWorkspaceStore((s) => s.sideBySide);
export const useMeshOpacity = () => useWorkspaceStore((s) => s.meshOpacity);
export const useUploadModalOpen = () => useWorkspaceStore((s) => s.uploadModalOpen);
export const useOverlays = () => useWorkspaceStore((s) => s.overlays);
export const useSlicePositions = () => useWorkspaceStore((s) => s.slicePositions);
