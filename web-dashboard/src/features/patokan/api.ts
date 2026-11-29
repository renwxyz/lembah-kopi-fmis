import { getApiError } from "@/lib/api-error";
import type { ApiResponse } from "@/types/api";
import type { Landmark, LandmarkInput } from "./types";

export async function getLandmarks(): Promise<Landmark[]> {
  const res = await fetch("/api/patokan");
  if (!res.ok) throw await getApiError(res);
  const payload = (await res.json()) as ApiResponse<Landmark[]>;
  return payload.data;
}

export async function createLandmark(input: LandmarkInput): Promise<Landmark> {
  const res = await fetch("/api/patokan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw await getApiError(res);
  const payload = (await res.json()) as ApiResponse<Landmark>;
  return payload.data;
}

export async function updateLandmark(id: string, input: LandmarkInput): Promise<Landmark> {
  const res = await fetch(`/api/patokan/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw await getApiError(res);
  const payload = (await res.json()) as ApiResponse<Landmark>;
  return payload.data;
}

export async function deleteLandmark(id: string): Promise<void> {
  const res = await fetch(`/api/patokan/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) throw await getApiError(res);
}
