import { NextResponse } from "next/server";
import { readJson, withErrors } from "@/lib/errors";
import { createRequest, listRequests } from "@/lib/requests";
import { createRequestSchema, listQuerySchema, parse } from "@/lib/validation";

export const GET = withErrors(async (req) => {
  const params = Object.fromEntries(
    [...req.nextUrl.searchParams].filter(([, value]) => value !== "")
  );
  const query = parse(listQuerySchema, params);
  const { items, pagination } = await listRequests(query);
  return NextResponse.json({ data: items, pagination });
});

export const POST = withErrors(async (req) => {
  const input = parse(createRequestSchema, await readJson(req));
  const created = await createRequest(input);
  return NextResponse.json(
    { data: created },
    { status: 201, headers: { Location: `/api/requests/${created.reference}` } }
  );
});
