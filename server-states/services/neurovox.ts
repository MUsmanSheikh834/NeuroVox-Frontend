import { z } from "zod";
import { api } from "../client";
import { endpoints } from "../endpoints";

export type MriModality = "T1" | "T1ce" | "T2" | "FLAIR";
export type CodecOperatingPoint = "low" | "balanced" | "high";
export type FederatedAlgorithm = "fedavg" | "fedprox";
export type FederatedPartition = "non-iid" | "iid";

export const healthSchema = z.object({
  status: z.string(),
  service: z.string(),
  version: z.string(),
  pytorch_version: z.string(),
  monai_available: z.boolean(),
  flower_available: z.boolean(),
  seeded_cases: z.number(),
  disclaimer: z.string(),
});

export const caseSummarySchema = z.object({
  case_id: z.string(),
  cohort: z.string(),
  provenance: z.string(),
  modalities: z.array(z.string()),
  shape: z.array(z.number()),
  split: z.string(),
});

export const caseListSchema = z.object({
  total: z.number(),
  items: z.array(caseSummarySchema),
});

export const surfaceMeshSchema = z.object({
  vertices: z.array(z.number()),
  indices: z.array(z.number()),
});

export const meshSurfacesSchema = z.object({
  brain: surfaceMeshSchema,
  wt: surfaceMeshSchema,
  tc: surfaceMeshSchema,
  et: surfaceMeshSchema,
});

export const meshGeometrySchema = z.object({
  brain_points: z.array(z.array(z.number())),
  wt_points: z.array(z.array(z.number())),
  tc_points: z.array(z.array(z.number())),
  et_points: z.array(z.array(z.number())),
  surfaces: meshSurfacesSchema.optional(),
});

export type SurfaceMesh = z.infer<typeof surfaceMeshSchema>;
export type MeshSurfaces = z.infer<typeof meshSurfacesSchema>;

export const segmentationMetricsSchema = z.object({
  dice: z.number(),
  iou: z.number(),
  hd95_mm: z.number(),
  wt_dice: z.number(),
  tc_dice: z.number(),
  et_dice: z.number(),
  model_version: z.string(),
});

export const compressionSummarySchema = z.object({
  compression_ratio: z.number(),
  psnr_db: z.number(),
  ssim: z.number(),
  latent_mb: z.number(),
  dice_delta_pct: z.number(),
});

export const molecularMarkerPredictionSchema = z.object({
  marker: z.string(),
  probability: z.number(),
  provenance_tag: z.string(),
  model_version: z.string(),
  disclaimer: z.string(),
});

export const volumePackSchema = z.object({
  case_id: z.string(),
  cohort: z.string(),
  provenance: z.string(),
  modality: z.string(),
  dimensions: z.array(z.number()),
  voxel_spacing_mm: z.array(z.number()),
  original_b64: z.string(),
  reconstructed_b64: z.string(),
  residual_b64: z.string(),
  mask_b64: z.string(),
  mesh: meshGeometrySchema,
  segmentation_metrics: segmentationMetricsSchema,
  compression_summary: compressionSummarySchema,
  molecular_snapshot: z.array(molecularMarkerPredictionSchema),
  inference_ms: z.number(),
  disclaimer: z.string(),
});

export const pipelineRunSchema = z.object({
  case_id: z.string(),
  status: z.string(),
  inference_ms: z.number(),
  dice: z.number(),
  compression_ratio: z.number(),
});

export const rateDistortionPointSchema = z.object({
  label: z.string(),
  ratio: z.number(),
  bpp: z.number(),
  psnr_db: z.number(),
  task_dice: z.number(),
  std_dice: z.number(),
});

export const codecTaskRowSchema = z.object({
  task: z.string(),
  bitrate: z.string(),
  ratio: z.string(),
  recon_ms: z.number(),
  retention_summary: z.string(),
});

export const compressionLabSchema = z.object({
  case_id: z.string(),
  modality: z.string(),
  operating_point: z.enum(["low", "balanced", "high"]),
  gan_refinement: z.boolean(),
  original_mb: z.number(),
  compressed_mb: z.number(),
  compression_ratio: z.number(),
  bpp: z.number(),
  psnr_db: z.number(),
  ssim: z.number(),
  dice_before: z.number(),
  dice_after: z.number(),
  dice_delta_pct: z.number(),
  retention_status: z.string(),
  recon_ms: z.number(),
  rate_distortion_curve: z.array(rateDistortionPointSchema),
  codec_breakdown: z.array(codecTaskRowSchema),
});

export const federatedClientSchema = z.object({
  client_id: z.string(),
  name: z.string(),
  split_label: z.string(),
  samples: z.number(),
  skew_note: z.string(),
  distribution: z.array(z.number()),
  local_epochs: z.number(),
  participation_pct: z.number(),
  local_dice: z.number(),
  hd95_mm: z.number(),
  bytes_sent_mb: z.number(),
});

export const convergencePointSchema = z.object({
  round: z.number(),
  centralized: z.number(),
  federated: z.number(),
  local_only: z.number(),
  comm_mb: z.number(),
});

export const federatedMonitorSchema = z.object({
  algorithm: z.enum(["fedavg", "fedprox"]),
  partition: z.enum(["non-iid", "iid"]),
  num_clients: z.number(),
  global_dice: z.number(),
  centralized_dice: z.number(),
  dice_delta: z.number(),
  current_round: z.number(),
  total_rounds: z.number(),
  local_epochs: z.number(),
  total_transmitted_mb: z.number(),
  privacy_status: z.string(),
  privacy_detail: z.string(),
  threat_model: z.string(),
  raw_data_shared: z.boolean(),
  clients: z.array(federatedClientSchema),
  convergence: z.array(convergencePointSchema),
});

export const molecularMarkerCardSchema = z.object({
  name: z.string(),
  badge: z.string(),
  auroc: z.number(),
  f1: z.number(),
  ece: z.number(),
  sensitivity_pct: z.number(),
  specificity_pct: z.number(),
});

export const ablationRegimeSchema = z.object({
  regime: z.string(),
  auroc: z.number(),
  sensitivity: z.number(),
  specificity: z.number(),
  f1: z.number(),
  ece: z.number(),
  delta_auroc: z.number(),
});

export const rocPointSchema = z.object({
  fpr: z.number(),
  tpr_bridge: z.number(),
  tpr_baseline: z.number(),
});

export const molecularAuditCaseSchema = z.object({
  patient_id: z.string(),
  cohort: z.string(),
  provenance_tag: z.string(),
  predicted_summary: z.string(),
  biopsy_reference: z.string(),
  model_version: z.string(),
  status: z.string(),
});

export const molecularBridgeSchema = z.object({
  holdout_count: z.number(),
  untouched_real_holdout: z.boolean(),
  markers: z.array(molecularMarkerCardSchema),
  ablation_regimes: z.array(ablationRegimeSchema),
  roc_curve: z.array(rocPointSchema),
  audit_cases: z.array(molecularAuditCaseSchema),
});

export const cohortRegistrySchema = z.object({
  cohort: z.string(),
  role: z.string(),
  modalities: z.string(),
  seg_labels: z.string(),
  molecular_labels: z.string(),
  audit_status: z.string(),
});

export const splitAuditSchema = z.object({
  total_subjects: z.number(),
  train_pct: z.number(),
  val_pct: z.number(),
  test_pct: z.number(),
  has_leakage: z.boolean(),
  overlap_ids: z.array(z.string()),
});

export const experimentRunSchema = z.object({
  run_id: z.string(),
  module: z.string(),
  seed: z.number(),
  config_file: z.string(),
  timestamp: z.string(),
});

export const datasetsOverviewSchema = z.object({
  cohorts: z.array(cohortRegistrySchema),
  split_audit: splitAuditSchema,
  preprocessing_steps: z.array(z.string()),
  experiment_runs: z.array(experimentRunSchema),
  software_stack: z.string(),
});

export const exportBundleSchema = z.object({
  filename: z.string(),
  content_type: z.string(),
  payload: z.string(),
  generated_at: z.string(),
  artifact_count: z.number(),
});

export type HealthInfo = z.infer<typeof healthSchema>;
export type CaseSummary = z.infer<typeof caseSummarySchema>;
export type CaseList = z.infer<typeof caseListSchema>;
export type VolumePack = z.infer<typeof volumePackSchema>;
export type PipelineRunResult = z.infer<typeof pipelineRunSchema>;
export type CompressionLabData = z.infer<typeof compressionLabSchema>;
export type FederatedMonitorData = z.infer<typeof federatedMonitorSchema>;
export type MolecularBridgeData = z.infer<typeof molecularBridgeSchema>;
export type DatasetsOverviewData = z.infer<typeof datasetsOverviewSchema>;
export type ExportBundleResult = z.infer<typeof exportBundleSchema>;

export async function fetchHealth(): Promise<HealthInfo> {
  return api.get(endpoints.neurovox.health, { schema: healthSchema });
}

export async function fetchCases(): Promise<CaseList> {
  return api.get(endpoints.neurovox.cases, { schema: caseListSchema });
}

export async function uploadNiftiCase(params: {
  file: File;
  cohort: string;
  modality: MriModality;
}): Promise<CaseSummary> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("cohort", params.cohort);
  form.append("modality", params.modality);
  return api.post(endpoints.neurovox.uploadCase, form, {
    schema: caseSummarySchema,
    timeoutMs: 30_000,
  });
}

export async function fetchVolumePack(
  caseId: string,
  modality: MriModality = "T1ce",
  operatingPoint: CodecOperatingPoint = "balanced"
): Promise<VolumePack> {
  return api.get(endpoints.neurovox.volumePack(caseId), {
    query: { modality, operating_point: operatingPoint },
    schema: volumePackSchema,
  });
}

export async function runCasePipeline(caseId: string): Promise<PipelineRunResult> {
  return api.post(endpoints.neurovox.runPipeline(caseId), undefined, {
    schema: pipelineRunSchema,
  });
}

export async function fetchCompressionLab(params: {
  caseId: string;
  modality: MriModality;
  operatingPoint: CodecOperatingPoint;
  ganRefinement: boolean;
}): Promise<CompressionLabData> {
  return api.get(endpoints.neurovox.compressionLab, {
    query: {
      case_id: params.caseId,
      modality: params.modality,
      operating_point: params.operatingPoint,
      gan_refinement: params.ganRefinement,
    },
    schema: compressionLabSchema,
  });
}

export async function runCodecEncodeDecode(body: {
  case_id: string;
  modality: MriModality;
  operating_point: CodecOperatingPoint;
  gan_refinement: boolean;
}): Promise<CompressionLabData> {
  return api.post(endpoints.neurovox.encodeDecode, body, {
    schema: compressionLabSchema,
  });
}

export async function fetchFederatedMonitor(params: {
  algorithm: FederatedAlgorithm;
  partition: FederatedPartition;
  numClients: number;
}): Promise<FederatedMonitorData> {
  return api.get(endpoints.neurovox.federatedMonitor, {
    query: {
      algorithm: params.algorithm,
      partition: params.partition,
      num_clients: params.numClients,
    },
    schema: federatedMonitorSchema,
  });
}

export async function fetchMolecularBridge(): Promise<MolecularBridgeData> {
  return api.get(endpoints.neurovox.molecularBridge, {
    schema: molecularBridgeSchema,
  });
}

export async function fetchDatasetsOverview(): Promise<DatasetsOverviewData> {
  return api.get(endpoints.neurovox.datasetsOverview, {
    schema: datasetsOverviewSchema,
  });
}

export async function exportResearchBundle(body: {
  format: "json" | "csv" | "summary";
  artifacts: string[];
  case_id?: string;
}): Promise<ExportBundleResult> {
  return api.post(endpoints.neurovox.exportBundle, body, {
    schema: exportBundleSchema,
  });
}
