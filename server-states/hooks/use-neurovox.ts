"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys";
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
  uploadNiftiCase,
  type CodecOperatingPoint,
  type FederatedAlgorithm,
  type FederatedPartition,
  type MriModality,
} from "../services/neurovox";

export function useBackendHealth() {
  return useQuery({
    queryKey: queryKeys.neurovox.health(),
    queryFn: fetchHealth,
    refetchInterval: 30_000,
  });
}

export function usePatientCases() {
  return useQuery({
    queryKey: queryKeys.neurovox.cases(),
    queryFn: fetchCases,
  });
}

export function useVolumePack(
  caseId: string,
  modality: MriModality,
  operatingPoint: CodecOperatingPoint = "balanced"
) {
  return useQuery({
    queryKey: queryKeys.neurovox.volumePack(caseId, modality, operatingPoint),
    queryFn: () => fetchVolumePack(caseId, modality, operatingPoint),
    enabled: Boolean(caseId),
  });
}

export function useUploadNiftiMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadNiftiCase,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.neurovox.cases() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.neurovox.datasets() });
    },
  });
}

export function useRunPipelineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runCasePipeline,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.neurovox.volumePacks() });
    },
  });
}

export function useCompressionLab(params: {
  caseId: string;
  modality: MriModality;
  operatingPoint: CodecOperatingPoint;
  ganRefinement: boolean;
}) {
  return useQuery({
    queryKey: queryKeys.neurovox.compression(params),
    queryFn: () => fetchCompressionLab(params),
  });
}

export function useEncodeDecodeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runCodecEncodeDecode,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.neurovox.compression({
          caseId: variables.case_id,
          modality: variables.modality,
          operatingPoint: variables.operating_point,
          ganRefinement: variables.gan_refinement,
        }),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.neurovox.volumePacks() });
    },
  });
}

export function useFederatedMonitor(params: {
  algorithm: FederatedAlgorithm;
  partition: FederatedPartition;
  numClients: number;
}) {
  return useQuery({
    queryKey: queryKeys.neurovox.federated(params),
    queryFn: () => fetchFederatedMonitor(params),
  });
}

export function useMolecularBridge() {
  return useQuery({
    queryKey: queryKeys.neurovox.molecular(),
    queryFn: fetchMolecularBridge,
  });
}

export function useDatasetsOverview() {
  return useQuery({
    queryKey: queryKeys.neurovox.datasets(),
    queryFn: fetchDatasetsOverview,
  });
}

export function useExportBundleMutation() {
  return useMutation({
    mutationFn: exportResearchBundle,
  });
}
