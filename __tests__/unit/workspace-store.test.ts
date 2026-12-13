import { useWorkspaceStore } from "@/server-states/store/workspace-store";

describe("workspace store", () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetWorkspace();
  });

  it("initializes with sensible radiology workstation defaults", () => {
    const state = useWorkspaceStore.getState();
    expect(state.activeCaseId).toBe("BraTS21_00421");
    expect(state.activeModality).toBe("T1ce");
    expect(state.viewSource).toBe("original");
    expect(state.sideBySide).toBe(false);
    expect(state.overlays.wt.visible).toBe(true);
    expect(state.overlays.tc.visible).toBe(true);
    expect(state.overlays.et.visible).toBe(true);
    expect(state.meshOpacity).toBe(45);
  });

  it("updates active case, modality, view source, and side-by-side comparison", () => {
    const store = useWorkspaceStore.getState();
    store.setActiveCase("TCGA-02-0047", "Real Cohort");
    store.setActiveModality("FLAIR");
    store.setViewSource("codec");
    store.setSideBySide(true);

    const next = useWorkspaceStore.getState();
    expect(next.activeCaseId).toBe("TCGA-02-0047");
    expect(next.activeModality).toBe("FLAIR");
    expect(next.viewSource).toBe("codec");
    expect(next.sideBySide).toBe(true);
  });

  it("toggles tumor sub-region layers and clamps opacity and slice indices", () => {
    const store = useWorkspaceStore.getState();
    store.toggleOverlay("wt");
    store.setOverlayOpacity("tc", 55);
    store.setSlicePosition("axial", 0.72);
    store.setMeshOpacity(80);

    const next = useWorkspaceStore.getState();
    expect(next.overlays.wt.visible).toBe(false);
    expect(next.overlays.tc.opacity).toBe(55);
    expect(next.slicePositions.axial).toBeCloseTo(0.72);
    expect(next.meshOpacity).toBe(80);
  });
});
