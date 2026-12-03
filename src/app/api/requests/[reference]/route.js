import { NextResponse } from "next/server";
import { readJson, withErrors } from "@/lib/errors";
import { getRequest, removeRequest, updateRequest } from "@/lib/requests";
import { parse, updateRequestSchema } from "@/lib/validation";

async function referenceFrom(params) {
  const { reference } = await params;
  return reference.toUpperCase();
}

export const GET = withErrors(async (req, { params }) => {
  const request = await getRequest(await referenceFrom(params));
  return NextResponse.json({ data: request });
});

export const PATCH = withErrors(async (req, { params }) => {
  const reference = await referenceFrom(params);
  const changes = parse(updateRequestSchema, await readJson(req));
  const updated = await updateRequest(reference, changes);
  return NextResponse.json({ data: updated });
});

export const DELETE = withErrors(async (req, { params }) => {
  await removeRequest(await referenceFrom(params));
  return new NextResponse(null, { status: 204 });
});
