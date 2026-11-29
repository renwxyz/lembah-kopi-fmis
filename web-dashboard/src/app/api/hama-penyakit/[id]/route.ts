import type { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/server/backend-proxy";
import { invalidIdResponse, isSafeResourceId } from "@/lib/server/safe-id";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  if (!isSafeResourceId(id)) return invalidIdResponse();
  return proxyToBackend({
    request,
    path: `/hama-penyakit/${encodeURIComponent(id)}`,
  });
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  if (!isSafeResourceId(id)) return invalidIdResponse();
  return proxyToBackend({
    request,
    path: `/hama-penyakit/${encodeURIComponent(id)}`,
  });
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  if (!isSafeResourceId(id)) return invalidIdResponse();
  return proxyToBackend({
    request,
    path: `/hama-penyakit/${encodeURIComponent(id)}`,
  });
}

