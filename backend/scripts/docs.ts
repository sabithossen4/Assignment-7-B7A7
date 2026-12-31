import "../src/routes";
import { openapi, exampleData } from "../src/documentation";
import { mkdirSync, writeFileSync } from "node:fs";
type Field = {
  type?: string;
  format?: string;
  enum?: string[];
  default?: unknown;
};
type Operation = {
  summary: string;
  security?: unknown[];
  description?: string;
  parameters?: { in: string; name: string; schema: Field }[];
  requestBody?: {
    content: {
      "application/json": { schema: { properties?: Record<string, Field> } };
    };
  };
  responses: object;
};
const vars = new Set([
  "email",
  "password",
  "accessToken",
  "refreshToken",
  "idToken",
]);
function variable(key: string) {
  vars.add(key);
  return "{{" + key + "}}";
}
const samples: Record<string, unknown> = {
  name: "Applied Science",
  role: "INSTRUCTOR",
  q: "CS",
  code: "CS202",
  title: "Data Structures",
  label: "A",
  credits: 3,
  capacity: 25,
  weekday: 2,
  startMinute: 540,
  endMinute: 600,
  marks: 88,
  maximum: 100,
  amountCents: 2500,
  description: "Semester tuition",
  courseIds: [variable("prerequisiteId")],
  opens: "2027-01-01T00:00:00Z",
  closes: "2027-02-01T00:00:00Z",
  start: "2027-02-02T00:00:00Z",
  end: "2027-06-01T00:00:00Z",
};
function sample(k: string, s: Field) {
  if (s.format === "date") return "2027-02-02";
  if (s.format === "date-time" && k === "date") return "2027-02-02T12:00:00Z";
  return (
    samples[k] ??
    s.default ??
    s.enum?.[0] ??
    (s.type === "boolean" ? true : s.type === "integer" ? 1 : variable(k))
  );
}
const groups = new Map<string, unknown[]>();
for (const [path, methods] of Object.entries(openapi().paths)) {
  for (const [verb, operation] of Object.entries(methods)) {
    const op = operation as Operation;
    const parts = path.slice(1).split("/");
    const group = parts[0],
      key = group === "admin" ? "userId" : group.replace(/s$/, "") + "Id";
    const segments = parts.map((p) => (p === "{id}" ? variable(key) : p));
    const query = (op.parameters || [])
      .filter((p) => p.in === "query")
      .map((p) => ({
        key: p.name,
        value: String(sample(p.name, p.schema)),
        disabled: ![
          "page",
          "limit",
          "session_id",
          "proof",
          "code",
          "state",
        ].includes(p.name),
      }));
    const schema = op.requestBody?.content["application/json"].schema;
    const body = Object.fromEntries(
      Object.entries(schema?.properties || {}).map(([k, s]) => [
        k,
        sample(k, s),
      ]),
    );
    const header = schema
      ? [{ key: "Content-Type", value: "application/json" }]
      : [];
    if (path.endsWith("webhook"))
      header.push({ key: "Stripe-Signature", value: variable("signature") });
    const url = {
      raw:
        "{{baseUrl}}/" +
        segments.join("/") +
        (query.some((q) => !q.disabled)
          ? "?" +
            query
              .filter((q) => !q.disabled)
              .map((q) => q.key + "=" + q.value)
              .join("&")
          : ""),
      host: ["{{baseUrl}}"],
      path: segments,
      query,
    };
    const request = {
      method: verb.toUpperCase(),
      url,
      header,
      auth: op.security?.length
        ? {
            type: "bearer",
            bearer: [
              { key: "token", value: "{{accessToken}}", type: "string" },
            ],
          }
        : { type: "noauth" },
      description:
        (op.description || op.summary) +
        " · " +
        path +
        (path.endsWith("webhook")
          ? " — deliver the original signed JSON via Stripe."
          : ""),
      body: schema
        ? { mode: "raw", raw: JSON.stringify(body, null, 2) }
        : undefined,
    };
    const expected = Object.keys(op.responses)[0];
    const example = (code: number, data: object) => ({
      name: code < 300 ? "Success envelope" : "Error envelope",
      code,
      originalRequest: request,
      header: [{ key: "Content-Type", value: "application/json" }],
      body: JSON.stringify(data, null, 2),
    });
    const examples = [
      example(Number(expected), {
        success: true,
        message: "Operation successful",
        data: exampleData(path, verb),
      }),
      example(400, {
        success: false,
        message: "Validation failed",
        errors: [{ path: "id", message: "Invalid UUID" }],
      }),
    ];
    const event =
      path === "/auth/login" || path === "/auth/refresh-token"
        ? [
            {
              listen: "test",
              script: {
                type: "text/javascript",
                exec: [
                  "if (pm.response.code === 200) {",
                  "  const data = pm.response.json().data;",
                  '  pm.environment.set("accessToken", data.accessToken);',
                  '  pm.environment.set("refreshToken", data.refreshToken);',
                  "}",
                ],
              },
            },
          ]
        : [];
    if (!groups.has(group)) groups.set(group, []);
    groups
      .get(group)!
      .push({ name: op.summary, request, response: examples, event });
  }
}
mkdirSync("postman", { recursive: true });
const write = (file: string, data: object) =>
  writeFileSync(
    "postman/" + file + ".json",
    JSON.stringify(data, null, 2) + "\n",
  );
write("University.postman_collection", {
  info: {
    name: "University Management System",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    description:
      "Select a local or production environment. Set email and password locally and run Start a session. Set resource IDs from list results. Examples illustrate the envelopes. Use real dates in the selected semester.",
  },
  item: Array.from(groups, ([name, item]) => ({ name, item })),
});
for (const [name, baseUrl] of [
  ["Local", "http://localhost:7078/api/v1"],
  ["Production", "https://campus-api-0729.vercel.app/api/v1"],
]) {
  write(name + ".postman_environment", {
    name: "Campus 7 " + name,
    _postman_variable_scope: "environment",
    values: [
      { key: "baseUrl", value: baseUrl, enabled: true },
      ...[...vars].map((key) => ({
        key,
        value: "",
        type: /token|password|signature|proof/i.test(key)
          ? "secret"
          : "default",
        enabled: true,
      })),
    ],
  });
}
