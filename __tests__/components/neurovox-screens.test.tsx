import {
  fetchMock,
  installFetchMock,
  jsonResponse,
  renderWithProviders,
  screen,
  waitFor,
} from "../test-utils";
import { OverviewScreen } from "@/app/[locale]/(marketing)/_components/overview-screen";
import { FederatedScreen } from "@/app/[locale]/(marketing)/federated/_components/federated-screen";
import { MolecularScreen } from "@/app/[locale]/(marketing)/molecular/_components/molecular-screen";
import { DatasetsScreen } from "@/app/[locale]/(marketing)/datasets/_components/datasets-screen";

jest.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => "/",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("@/components/shared/brain-volume-3d", () => ({
  BrainVolume3D: () => <div data-testid="mock-3d-viewer">3D Mesh</div>,
}));

describe("NeuroVox Workstation Screens", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("renders OverviewScreen and displays live backend readiness when health resolves", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/health")) {
        return jsonResponse({
          status: "ok",
          service: "neurovox-backend",
          version: "0.1.0",
          pytorch_version: "2.15.0",
          monai_available: true,
          flower_available: true,
          seeded_cases: 4,
          disclaimer: "Research Prototype Only — Not for Clinical Diagnosis",
        });
      }
      return jsonResponse({}, 404);
    });

    renderWithProviders(<OverviewScreen />);
    expect(
      screen.getByRole("heading", {
        name: /Privacy-Aware Radiogenomic AI for 3D Brain Tumor Analysis/i,
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/FastAPI Backend: Ready/i)).toBeInTheDocument();
    });
  });

  it("renders FederatedScreen with live hospital client topology", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        algorithm: "fedavg",
        partition: "non-iid",
        num_clients: 4,
        global_dice: 0.892,
        centralized_dice: 0.903,
        dice_delta: -0.011,
        current_round: 20,
        total_rounds: 20,
        local_epochs: 3,
        total_transmitted_mb: 412.8,
        privacy_status: "Raw Data Local · Standard FedAvg",
        privacy_detail: "No DP Noise · Weights Only",
        threat_model: "Honest-but-curious aggregation server.",
        raw_data_shared: false,
        clients: [
          {
            client_id: "client-hospital-a",
            name: "Hospital A (BraTS-Core)",
            split_label: "BraTS-Core (3T Multi-Site)",
            samples: 312,
            skew_note: "T1ce / FLAIR skew",
            distribution: [55, 30, 15],
            local_epochs: 3,
            participation_pct: 100,
            local_dice: 0.904,
            hd95_mm: 3.9,
            bytes_sent_mb: 103.2,
          },
        ],
        convergence: [
          { round: 0, centralized: 0.58, federated: 0.56, local_only: 0.55, comm_mb: 0 },
        ],
      })
    );

    renderWithProviders(<FederatedScreen />);
    await waitFor(() => {
      expect(screen.getByText(/Hospital A \(BraTS-Core\)/i)).toBeInTheDocument();
    });
  });

  it("renders MolecularScreen and DatasetsScreen with validated holdout and zero-leakage metrics", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/molecular/bridge")) {
        return jsonResponse({
          holdout_count: 186,
          untouched_real_holdout: true,
          markers: [
            {
              name: "IDH1/2 Mutation Status",
              badge: "Biopsy / Sequencing",
              auroc: 0.914,
              f1: 0.882,
              ece: 0.032,
              sensitivity_pct: 88.9,
              specificity_pct: 90.2,
            },
          ],
          ablation_regimes: [
            {
              regime: "Synthetic / Domain Adaptation Bridge",
              auroc: 0.914,
              sensitivity: 0.889,
              specificity: 0.902,
              f1: 0.895,
              ece: 0.032,
              delta_auroc: 0.083,
            },
          ],
          roc_curve: [{ fpr: 0, tpr_bridge: 0, tpr_baseline: 0 }],
          audit_cases: [
            {
              patient_id: "TCGA-02-0047",
              cohort: "TCGA-GBM",
              provenance_tag: "Real Biopsy Ground Truth",
              predicted_summary: "12% / 84% / 7%",
              biopsy_reference: "IDH-WT · MGMT-Meth",
              model_version: "MolNet-v2.4",
              status: "Research Estimate",
            },
          ],
        });
      }
      return jsonResponse({
        cohorts: [
          {
            cohort: "BraTS (2015–2021+)",
            role: "Main 3D Segmentation",
            modalities: "T1, T1ce, T2, FLAIR",
            seg_labels: "Yes",
            molecular_labels: "Verify MGMT",
            audit_status: "Verified",
          },
        ],
        split_audit: {
          total_subjects: 1995,
          train_pct: 70,
          val_pct: 15,
          test_pct: 15,
          has_leakage: false,
          overlap_ids: [],
        },
        preprocessing_steps: [
          "1. Z-Score Norm",
          "2. 1mm³ Resample",
          "3. 128³ Patch Crop",
          "4. Provenance Tag",
        ],
        experiment_runs: [
          {
            run_id: "run_seg_042",
            module: "Segmentation",
            seed: 42,
            config_file: "unet_brats.yaml",
            timestamp: "2026-12-10 14:22",
          },
        ],
        software_stack: "PyTorch 2.15 · MONAI 1.6",
      });
    });

    renderWithProviders(<MolecularScreen />);
    await waitFor(() => {
      expect(screen.getByText(/IDH1\/2 Mutation Status/i)).toBeInTheDocument();
    });

    renderWithProviders(<DatasetsScreen />);
    await waitFor(() => {
      expect(screen.getByText(/BraTS \(2015–2021\+\)/i)).toBeInTheDocument();
    });
  });
});
