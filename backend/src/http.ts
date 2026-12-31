import express, { Request, Response, NextFunction } from "express";
import { z, empty, byId, Role, Actor, check, Problem, Prisma } from "./core";
import { authorize } from "./modules/auth";
export const router = express.Router();
export const specs: {
  method: string;
  path: string;
  summary: string;
  roles: Role[];
  schema: z.ZodType;
  status: number;
}[] = [];
export const ok = (res: Response, data: unknown, status = 200) =>
  res
    .status(status)
    .json({ success: true, message: "Operation successful", data });
type Controller<T> = (body: T, actor: Actor, id: string) => Promise<unknown>;
export function route<S extends z.ZodType>(
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  summary: string,
  roles: Role[],
  schema: S,
  controller: Controller<z.output<S>>,
  status = 200,
) {
  specs.push({ method, path, summary, roles, schema, status });
  router[method](path, async (req, res) => {
    let actor: Actor | undefined;
    if (roles.length) {
      actor = await authorize(req.headers.authorization);
      check(roles.includes(actor.role), 403, "Permission denied");
    }
    const params = path.includes(":id") ? byId.parse(req.params).id : "";
    if (method !== "get") empty.parse(req.query);
    if (method === "get" && req.body !== undefined) empty.parse(req.body);
    const input = schema.parse(
      method === "get" ? req.query : req.body === undefined ? {} : req.body,
    );
    ok(res, await controller(input, actor!, params), status);
  });
}
export function errors(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  let status = 500,
    message = "Internal server error",
    issues: unknown[] = [];
  if (error instanceof Problem) {
    status = error.status;
    message = error.message;
  } else if (error instanceof z.ZodError) {
    status = 400;
    message = "Validation failed";
    issues = error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message,
    }));
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const lookup: Record<string, [number, string]> = {
      P2002: [409, "Duplicate record"],
      P2003: [400, "Invalid reference"],
      P2025: [404, "Record not found"],
      P2034: [409, "Concurrent change. Retry the request"],
      P2004: [409, "Constraint violation"],
      P2010: [503, "Database query unavailable"],
    };
    [status, message] = lookup[error.code] || [503, "Database unavailable"];
  } else if (error instanceof Error && "type" in error) {
    if (error.type === "entity.parse.failed") {
      status = 400;
      message = "Malformed JSON";
    } else if (error.type === "entity.too.large") {
      status = 413;
      message = "Payload too large";
    } else if (String(error.type).startsWith("Stripe")) {
      status = 502;
      message = "Payment gateway request failed";
    }
  }
  if (status >= 500)
    console.error(
      "Request failed",
      status,
      error instanceof Error ? error.name : "unknown",
    );
  res.status(status).json({ success: false, message, errors: issues });
}
