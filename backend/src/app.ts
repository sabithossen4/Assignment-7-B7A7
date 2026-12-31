
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { limit, Problem, env, check } from "./core";
import { router, ok, errors } from "./http";
import "./routes";
import { webhook } from "./modules/billing";
import { openapi } from "./documentation";
const app = express();
app.disable("x-powered-by");
app.use(helmet(), cors({ origin: process.env.CORS_ORIGIN || false }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.get("/", (_req, res) =>
  ok(res, {
    name: "University Management System",
    api: env.API_URL,
    docs: "/openapi.json",
  }),
);
app.get("/openapi.json", (_req, res) => res.json(openapi()));
app.use("/api/v1", async (req, res, next) => {
  const ip = process.env.VERCEL
    ? req.get("x-vercel-forwarded-for")?.split(",")[0] || req.ip
    : req.ip;
  await limit(ip || "unknown", req.path.startsWith("/auth/"));
  next();
});


app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res) => {
    check(Buffer.isBuffer(req.body), 400, "Raw JSON required");
    ok(res, await webhook(req.body, req.get("stripe-signature") || ""));
  },
);
app.use("/api/v1", express.json({ limit: "64kb" }), router);
app.use(() => {
  throw new Problem(404, "Route not found");
});
app.use(errors);
export default app;
