import { NextResponse } from "next/server";
import { readJson, withErrors } from "@/lib/errors";
import { transitionRequest } from "@/lib/requests";
import { parse, transitionSchema } from "@/lib/validation";

export const POST = withErrors(async (req, { params }) => {
  const { reference } = await params;
  const input = parse(transitionSchema, await readJson(req));
  const updated = await transitionRequest(reference.toUpperCase(), input);
  return NextResponse.json({ data: updated });
});
