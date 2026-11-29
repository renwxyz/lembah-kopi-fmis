import type { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/server/backend-proxy";
import { invalidIdResponse, isSafeResourceId } from "@/lib/server/safe-id";

interface RouteParams {
  params: Promise<{ id: string; mapping_id: string }>;
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id, mapping_id } = await params;
  if (!isSafeResourceId(id) || !isSafeResourceId(mapping_id)) return invalidIdResponse();
  return proxyToBackend({
    request,
    path: `/batch/${encodeURIComponent(id)}/panen/${encodeURIComponent(mapping_id)}`,
  });
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id, mapping_id } = await params;
  if (!isSafeResourceId(id) || !isSafeResourceId(mapping_id)) return invalidIdResponse();
  return proxyToBackend({
    request,
    path: `/batch/${encodeURIComponent(id)}/panen/${encodeURIComponent(mapping_id)}`,
  });
}

