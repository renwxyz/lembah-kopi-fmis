import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createLandmark, deleteLandmark, getLandmarks, updateLandmark } from "./api";
import type { LandmarkInput } from "./types";

export const landmarkKeys = {
  all: ["patokan"] as const,
  list: () => [...landmarkKeys.all, "list"] as const,
};

export function useLandmarks() {
  return useQuery({
    queryKey: landmarkKeys.list(),
    queryFn: getLandmarks,
    staleTime: 60 * 1000,
  });
}

export function useCreateLandmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LandmarkInput) => createLandmark(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: landmarkKeys.all }),
  });
}

export function useUpdateLandmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LandmarkInput }) => updateLandmark(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: landmarkKeys.all }),
  });
}

export function useDeleteLandmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteLandmark(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: landmarkKeys.all }),
  });
}
