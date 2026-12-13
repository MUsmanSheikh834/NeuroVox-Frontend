import { fetchMock, installFetchMock, jsonResponse } from "../test-utils";
import {
  exportResearchBundle,
  fetchCases,
  fetchCompressionLab,
  fetchDatasetsOverview,
  fetchFederatedMonitor,
  fetchHealth,
  fetchMolecularBridge,
  fetchVolumePack,
  runCasePipeline,
  runCodecEncodeDecode,
} from "@/server-states/services/neurovox";
import { endpoints } from "@/server-states/endpoints";
import { isApiError } from "@/server-states/errors";

function lastRequest(): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init };
}

describe("server-states/neurovox", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("fetchHealth validates the backend health payload against zod schema", async () => {
    const payload = {
      status: "ok",
      service: "neurovox-backend",
      version: "0.1.0",
      pytorch_version: "2.5.1",
      monai_available: true,
      flower_available: true,
      seeded_cases: 4,
      disclaimer: "Research Prototype Only — Not for Clinical Diagnosis",
    };
    fetchMock.mockResolvedValue(jsonResponse(payload));

    const result = await fetchHealth();
    expect(result).toEqual(payload);
    expect(lastRequest().url).toContain(endpoints.neurovox.health);
  });

  it("fetchCases parses the case list and rejects malformed responses", async () => {
    const validCases = {
      total: 1,
      items: [
        {
          case_id: "BraTS21_00421",
          cohort: "BraTS",
          provenance: "Real Cohort",
          modalities: ["T1", "T1ce", "T2", "FLAIR"],
          shape: [48, 48, 32],
          split: "test",
        },
      ],
    };
    fetchMock.mockResolvedValue(jsonResponse(validCases));

    const res = await fetchCases();
    expect(res.total).toBe(1);
    expect(res.items[0]?.case_id).toBe("BraTS21_00421");
    expect(lastRequest().url).toContain(endpoints.neurovox.cases);

    // Malformed payload missing `items` must throw a parse ApiError
    fetchMock.mockResolvedValue(jsonResponse({ total: 1 }));
    const err = await fetchCases().catch((e: unknown) => e);
    expect(isApiError(err)).toBe(true);
    if (isApiError(err)) {
      expect(err.kind).toBe("parse");
    }
  });

  it("fetchVolumePack sends modality and operating_point query parameters", async () => {
    const mockPack = {
      case_id: "BraTS21_00421",
      cohort: "BraTS",
      provenance: "Real Cohort",
      modality: "T1ce",
      dimensions: [8, 8, 8],
      voxel_spacing_mm: [1.0, 1.0, 1.0],
      original_b64: "AAAA",
      reconstructed_b64: "AAAA",
      residual_b64: "AAAA",
      mask_b64: "AAAA",
      mesh: {
        brain_points: [[0, 0, 0]],
        wt_points: [[0.1, 0.1, 0.1]],
        tc_points: [[0.1, 0.1, 0.1]],
        et_points: [[0.1, 0.1, 0.1]],
      },
      segmentation_metrics: {
        dice: 0.89,
        iou: 0.81,
        hd95_mm: 4.2,
        wt_dice: 0.92,
        tc_dice: 0.88,
        et_dice: 0.85,
        model_version: "Fed-v1.2",
      },
      compression_summary: {
        compression_ratio: 18.4,
        psnr_db: 38.6,
        ssim: 0.96,
        latent_mb: 8.05,
        dice_delta_pct: -0.4,
      },
      molecular_snapshot: [
        {
          marker: "IDH Mutation",
          probability: 0.14,
          provenance_tag: "Real-Validated",
          model_version: "MolNet-v2.4",
          disclaimer: "Research estimate — confirm via pathology.",
        },
      ],
      inference_ms: 1420,
      disclaimer: "Research Prototype Only — Not for Clinical Diagnosis",
    };
    fetchMock.mockResolvedValue(jsonResponse(mockPack));

    const result = await fetchVolumePack("BraTS21_00421", "T1ce", "balanced");
    expect(result.segmentation_metrics.dice).toBe(0.89);
    expect(lastRequest().url).toContain("modality=T1ce");
    expect(lastRequest().url).toContain("operating_point=balanced");
  });

  it("runCasePipeline posts to the case pipeline endpoint", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        case_id: "BraTS21_00421",
        status: "completed",
        inference_ms: 412,
        dice: 0.894,
        compression_ratio: 18.4,
      })
    );

    const res = await runCasePipeline("BraTS21_00421");
    expect(res.status).toBe("completed");
    expect(lastRequest().init.method).toBe("POST");
  });

  it("fetchCompressionLab and runCodecEncodeDecode validate codec telemetry", async () => {
    const labPayload = {
      case_id: "BraTS21_00421",
      modality: "FLAIR",
      operating_point: "balanced",
      gan_refinement: false,
      original_mb: 142.4,
      compressed_mb: 7.74,
      compression_ratio: 18.4,
      bpp: 0.43,
      psnr_db: 36.8,
      ssim: 0.964,
      dice_before: 0.896,
      dice_after: 0.892,
      dice_delta_pct: -0.4,
      retention_status: "Preserved",
      recon_ms: 42,
      rate_distortion_curve: [
        {
          label: "8x (0.98 bpp)",
          ratio: 8.0,
          bpp: 0.98,
          psnr_db: 41.4,
          task_dice: 0.895,
          std_dice: 0.891,
        },
      ],
      codec_breakdown: [
        {
          task: "Raw 3D MRI Volume",
          bitrate: "0.43 bpp",
          ratio: "18.4x",
          recon_ms: 42,
          retention_summary: "0.896 / 4.1 -> 0.892 / 4.2",
        },
      ],
    };
    fetchMock.mockResolvedValue(jsonResponse(labPayload));

    const getRes = await fetchCompressionLab({
      caseId: "BraTS21_00421",
      modality: "FLAIR",
      operatingPoint: "balanced",
      ganRefinement: false,
    });
    expect(getRes.compression_ratio).toBe(18.4);

    fetchMock.mockResolvedValue(
      jsonResponse({ ...labPayload, gan_refinement: true, psnr_db: 37.3 })
    );
    const postRes = await runCodecEncodeDecode({
      case_id: "BraTS21_00421",
      modality: "FLAIR",
      operating_point: "balanced",
      gan_refinement: true,
    });
    expect(postRes.gan_refinement).toBe(true);
    expect(lastRequest().init.method).toBe("POST");
  });

  it("fetchFederatedMonitor, fetchMolecularBridge, fetchDatasetsOverview, and exportResearchBundle validate responses", async () => {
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
          { round: 0, centralized: 0.58, federated: 0.56, local_only: 0.54, comm_mb: 0 },
        ],
      })
    );
    const fl = await fetchFederatedMonitor({
      algorithm: "fedavg",
      partition: "non-iid",
      numClients: 4,
    });
    expect(fl.raw_data_shared).toBe(false);

    fetchMock.mockResolvedValue(
      jsonResponse({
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
            regime: "No Bridge (Real Only Baseline)",
            auroc: 0.831,
            sensitivity: 0.784,
            specificity: 0.812,
            f1: 0.796,
            ece: 0.084,
            delta_auroc: 0.0,
          },
        ],
        roc_curve: [{ fpr: 0.0, tpr_bridge: 0.0, tpr_baseline: 0.0 }],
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
      })
    );
    const mol = await fetchMolecularBridge();
    expect(mol.holdout_count).toBe(186);

    fetchMock.mockResolvedValue(
      jsonResponse({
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
        software_stack: "PyTorch 2.5 · MONAI 1.4",
      })
    );
    const ds = await fetchDatasetsOverview();
    expect(ds.split_audit.has_leakage).toBe(false);

    fetchMock.mockResolvedValue(
      jsonResponse({
        filename: "neurovox_bundle.json",
        content_type: "application/json",
        payload: '{"ok":true}',
        generated_at: "2026-12-13T09:40:00Z",
        artifact_count: 2,
      })
    );
    const bundle = await exportResearchBundle({
      format: "json",
      artifacts: ["segmentation", "compression"],
    });
    expect(bundle.artifact_count).toBe(2);
  });
});
