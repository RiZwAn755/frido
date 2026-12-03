import { NextResponse } from "next/server";

function routeNotFound(req) {
  return NextResponse.json(
    {
      error: {
        code: "ROUTE_NOT_FOUND",
        message: `No API endpoint for ${req.method} ${req.nextUrl.pathname}`,
        details: null,
      },
    },
    { status: 404 }
  );
}

export const GET = routeNotFound;
export const POST = routeNotFound;
export const PUT = routeNotFound;
export const PATCH = routeNotFound;
export const DELETE = routeNotFound;
