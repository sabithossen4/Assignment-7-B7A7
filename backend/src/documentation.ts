import { env, z } from "./core";
import { specs } from "./http";
const error = {
  type: "object",
  properties: {
    success: { const: false },
    message: { type: "string" },
    errors: { type: "array", items: {} },
  },
  example: {
    success: false,
    message: "Validation failed",
    errors: [{ path: "email", message: "Invalid email address" }],
  },
};
const response = (description: string, schema: object) => ({
  description,
  content: { "application/json": { schema } },
});
export function exampleData(path: string, method: string) {
  const id = "00000000-0000-4000-8000-000000000001";
  const record = { id };
  const user = {
    id,
    name: "Demo Student",
    email: "student@campus7.example",
    role: "STUDENT",
    active: true,
    programId: id,
  };
  const section = {
    id,
    semesterId: id,
    courseId: id,
    instructorId: id,
    capacity: 25,
    label: "A",
    weekday: 2,
    startMinute: 540,
    endMinute: 595,
  };
  const course = {
    id,
    code: "CS202",
    credits: 3,
    title: "Data Structures",
    programId: id,
  };
  const fee = {
    id,
    studentId: id,
    semesterId: id,
    description: "Tuition",
    amountCents: 2500,
    paidAt: null,
  };
  const enrollment = {
    id,
    studentId: id,
    sectionId: id,
    score: null,
    points: null,
  };
  if (path === "/health")
    return {
      database: "ready",
      redis: "disabled",
      google: false,
      stripe: true,
      webhooks: true,
    };
  if (path === "/auth/logout") return { signedOut: true };
  if (path === "/auth/google/start")
    return { authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth" };
  if (path === "/auth/register" || path === "/users/me") return user;
  if (path.startsWith("/auth/"))
    return {
      role: "STUDENT",
      accessToken: "<JWT>",
      refreshToken: "<opaque refresh token>",
    };
  if (path === "/admin/stats")
    return {
      users: [{ role: "STUDENT", _count: 1 }],
      courses: 1,
      enrollments: 1,
      sections: 1,
      collectedCents: 2500,
    };
  if (path.includes("audit-logs"))
    return [{ id, action: "ENROLL", resource: id, actorId: id }];
  if (path.includes("/admin/users")) return method === "get" ? [user] : user;
  if (path.endsWith("/checkout"))
    return {
      paymentId: id,
      checkoutUrl: "https://checkout.stripe.com/",
      state: "PENDING",
      amountCents: 2500,
    };
  if (path.endsWith("/webhook")) return { received: true };
  if (path === "/payments") return [{ id, state: "PENDING", fee }];
  if (path.startsWith("/payments/"))
    return { id, state: path.endsWith("cancel") ? "CANCELLED" : "PAID" };
  if (path.endsWith("/attendance"))
    return { enrollmentId: id, present: true, date: "2027-02-02T00:00:00Z" };
  if (path.endsWith("/results"))
    return { enrollmentId: id, examId: id, marks: 86 };
  if (path.endsWith("/roster"))
    return [{ ...enrollment, student: user, attendance: [], results: [] }];
  if (path.endsWith("/report"))
    return {
      grades: { _count: 1, _avg: { score: 86, points: 3.5 } },
      present: 1,
      recorded: 1,
    };
  if (path.endsWith("/transcript"))
    return {
      credits: 3,
      gpa: 3.5,
      semesters: [{ semester: "Spring", credits: 3, gpa: 3.5 }],
      records: [{ ...enrollment, points: 3.5, score: 86 }],
    };
  if (path === "/courses" && method === "get")
    return { page: 1, total: 1, items: [course] };
  if (path.startsWith("/courses")) return course;
  const item = path.endsWith("/exams")
    ? {
        id,
        sectionId: id,
        name: "Final",
        maximum: 100,
        date: "2027-02-02T12:00:00Z",
      }
    : path.startsWith("/sections")
      ? section
      : path === "/enrollments"
        ? enrollment
        : path === "/fees"
          ? fee
          : path === "/departments"
            ? { id, name: "Applied Science" }
            : path === "/programs"
              ? { id, departmentId: id, name: "Computer Science" }
              : path === "/semesters"
                ? {
                    id,
                    name: "Spring",
                    opens: "2027-01-01T00:00:00Z",
                    closes: "2027-02-01T00:00:00Z",
                    start: "2027-02-02T00:00:00Z",
                    end: "2027-06-01T00:00:00Z",
                  }
                : record;
  return method === "get" ? [item] : item;
}
export function openapi() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const item of specs) {
    const { path, method, roles, status, summary } = item;
    const schema = z.toJSONSchema(item.schema, {
      io: "input",
      unrepresentable: "any",
    });
    const parameters: object[] = path.includes(":id")
      ? [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ]
      : [];
    const entries = Object.entries(schema.properties || {});
    if (method === "get")
      for (const [name, field] of entries)
        parameters.push({
          name,
          in: "query",
          schema: field,
          required: schema.required?.includes(name) || false,
        });
    const body =
      method !== "get" && entries.length
        ? { required: true, content: { "application/json": { schema } } }
        : undefined;
    const route = path.replace(":id", "{id}");
    paths[route] ??= {};
    paths[route][method] = {
      summary,
      tags: [path.split("/")[1]],
      description: roles.length
        ? "Allowed roles: " + roles.join(", ")
        : "Public or signed provider request",
      security: roles.length ? [{ bearer: [] }] : [],
      parameters,
      requestBody: body,
      responses: {
        [status]: response("Successful operation", {
          type: "object",
          properties: {
            success: { const: true },
            message: { type: "string" },
            data: { example: exampleData(route, method) },
          },
        }),
        default: response(
          "400 validation, 401 authentication, 403 role, 404 missing, 409 conflict, 429 rate limited, 503 dependency unavailable",
          error,
        ),
      },
    };
  }
  paths["/payments/webhook"] = {
    post: {
      summary: "Verify raw Stripe event",
      parameters: [
        {
          name: "Stripe-Signature",
          in: "header",
          required: true,
          schema: { type: "string" },
        },
      ],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object" } } },
      },
      responses: {
        200: response("Verified event", { type: "object" }),
        default: response("Signature or gateway error", error),
      },
    },
  };
  return {
    openapi: "3.1.0",
    info: {
      title: "University Management System",
      version: "1.0.0",
      description:
        "Use an access token from /auth/login. Times are UTC. Amounts are USD cents.",
    },
    servers: [{ url: env.API_URL }],
    components: {
      securitySchemes: {
        bearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
    },
    paths,
  };
}
