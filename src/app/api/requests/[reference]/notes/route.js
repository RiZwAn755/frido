import { NextResponse } from "next/server";
import { readJson, withErrors } from "@/lib/errors";
import { addNote } from "@/lib/requests";
import { noteSchema, parse } from "@/lib/validation";

export const POST = withErrors(async (req, { params }) => {
  const { reference } = await params;
  const { body } = parse(noteSchema, await readJson(req));
  const note = await addNote(reference.toUpperCase(), body);
  return NextResponse.json({ data: note }, { status: 201 });
});
