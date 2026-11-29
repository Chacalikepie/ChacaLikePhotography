import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdmin, UnauthorizedError } from "@/lib/auth";

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wrap an admin-only route handler: 401 when logged out, 400 on bad input. */
export function adminRoute<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      await requireAdmin();
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      if (err instanceof ZodError) {
        return NextResponse.json({ error: "Invalid request", issues: err.issues }, { status: 400 });
      }
      throw err;
    }
  };
}
