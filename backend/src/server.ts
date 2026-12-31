import app from "./app";
import { env } from "./core";
if (!process.env.VERCEL)
  app.listen(env.PORT, "127.0.0.1", () =>
    console.log("University API listening on", env.PORT),
  );
export default app;
