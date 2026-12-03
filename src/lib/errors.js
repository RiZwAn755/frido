import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

const DB_CONNECTION_CODES = ["P1001", "P1002", "P1008", "P1017", "P2024"];

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound() {
  return new ApiError(404, "NOT_FOUND", "Return request not found");
}

export async function readJson(req) {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
}

function toResponse(err) {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, details: err.details ?? null } },
      { status: err.status }
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    return toResponse(
      new ApiError(409, "DUPLICATE_LIVE_REQUEST", "This item on this order already has a live return request")
    );
  }

  console.error(err);

  const dbUnreachable =
    err instanceof Prisma.PrismaClientInitializationError ||
    (err instanceof Prisma.PrismaClientKnownRequestError && DB_CONNECTION_CODES.includes(err.code));
  if (dbUnreachable) {
    return toResponse(
      new ApiError(503, "DATABASE_UNAVAILABLE", "The database is not responding right now. Please try again in a moment")
    );
  }

  return toResponse(new ApiError(500, "INTERNAL_ERROR", "Something went wrong on our side"));
}

export function withErrors(handler) {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return toResponse(err);
    }
  };
}