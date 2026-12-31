import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const base = process.argv.includes("--live")
  ? "https://campus-0729.vercel.app"
  : "http://localhost:7077";
let count = 0;
function client() {
  let cookie = "";
  return async (path, body, expected = 200, method = body ? "POST" : "GET") => {
    const r = await fetch(base + path, {
      method,
      redirect: "manual",
      headers: {
        cookie,
        "x-campus": "1",
        "Content-Type": "application/json",
        Origin: base,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const result = path.startsWith("/api/") ? await r.json() : {};
    if (expected !== r.status) console.log(path, r.status, result.message);
    assert.equal(r.status, expected, path);
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    if (path === "/api/demo" && r.ok) {
      assert.ok(cookie.startsWith("campus_session="));
      assert.ok(!result.data.accessToken);
    }
    count++;
    return result.data;
  };
}
const pub = client(),
  a = client(),
  s = client(),
  i = client();
await pub("/admin", null, 307);
await pub("/api/admin/stats", null, 401);
await pub("/api/demo", { role: "owner" }, 400);
await pub(
  "/api/auth/register",
  { name: "Test", role: "ADMIN", email: "wrong" },
  400,
);
const menus = {
  admin: [
    "Overview",
    "Directory",
    "Programs",
    "Courses",
    "Terms",
    "Sections",
    "Fees",
    "Payments",
    "Audit log",
    "Profile",
  ],
  student: [
    "Overview",
    "Registration",
    "My classes",
    "Transcript",
    "Fees",
    "Payments",
    "Profile",
  ],
  instructor: [
    "Overview",
    "Sections",
    "Attendance",
    "Exams",
    "Reports",
    "Profile",
  ],
};
for (const [role, c] of [
  ["admin", a],
  ["instructor", i],
  ["student", s],
]) {
  assert.equal((await c("/api/demo", { role })).role, role);
  assert.equal((await c("/api/users/me")).role, role.toUpperCase());
  await Promise.all(
    menus[role].map((p) =>
      c(
        "/" +
          role +
          (p === "Overview" ? "" : "/" + p.toLowerCase().replaceAll(" ", "-")),
      ),
    ),
  );
}
await Promise.all(
  ["/", "/about", "/faq", "/services", "/contact", "/login", "/register"].map(
    (p) => pub(p),
  ),
);
await s("/admin", null, 307);
await s("/api/admin/stats", null, 403);
await i("/api/fees", null, 403);
await a("/api/admin/stats");
await a("/api/admin/audit-logs");
await a("/api/courses?page=1&limit=10&sort=title&direction=desc&q=CS");
await a("/api/courses?page=0", null, 400);
await a("/api/courses", { code: "a" }, 400);
const profile = await s("/api/users/me");
const code = "CS" + randomBytes(3).toString("hex").toUpperCase();
const course = await a(
  "/api/courses",
  {
    code,
    title: "Applied computing",
    programId: profile.programId,
    credits: 2,
  },
  201,
);
await a(
  "/api/courses/" + course.id,
  { title: "Applied computing seminar" },
  200,
  "PATCH",
);
await a("/api/courses/" + course.id, {}, 200, "DELETE");
await a("/api/courses/" + course.id, null, 404);
const enrollments = await s("/api/enrollments"),
  r = enrollments.find(
    (x) =>
      x.section.course.code === "CS101" &&
      x.section.semester.name === "Teaching term",
  );
const path = "/api/sections/" + r.section.id;
await s("/api/enrollments", { sectionId: r.section.id }, 409);
await i(path + "/roster");
await s(path + "/roster", null, 403);
if (!r.section.publishedAt) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 7 - r.section.weekday) % 7));
  await i(
    path + "/attendance",
    { date: d.toISOString().slice(0, 10), enrollmentId: r.id, present: true },
    200,
    "PUT",
  );
  const exams = await i(path + "/exams");
  const exam =
    exams[0] ||
    (await i(
      path + "/exams",
      {
        name: "Programming fundamentals",
        date: new Date(Date.now() - 86400000).toISOString(),
        maximum: 100,
      },
      201,
    ));
  const marks = "/api/exams/" + exam.id + "/results";
  await i(marks, { enrollmentId: r.id, marks: 110 }, 400, "PUT");
  await i(marks, { enrollmentId: r.id, marks: 86 }, 200, "PUT");
  await i(path + "/publish", {});
  await i(marks, { enrollmentId: r.id, marks: 82 }, 409, "PUT");
}
await i(path + "/report");
const transcript = await s("/api/students/me/transcript");
assert.ok(transcript.records.some((x) => x.id === r.id && x.score === 86));
await s("/api/fees");
await s("/api/payments");
const name = "Student " + code,
  password = randomBytes(18).toString("hex"),
  email = code + "@example.org";
const user = await pub("/api/auth/register", { name, email, password }, 201);
await pub("/api/auth/register", { name, email, password }, 409);
await a(
  "/api/admin/users/" + user.id,
  { programId: profile.programId },
  200,
  "PATCH",
);
await pub("/api/auth/login", { email, password });
const section = (await pub("/api/sections")).find(
  (x) => x.semester.name === "Registration term",
);
await pub("/api/enrollments", { sectionId: section.id }, 201);
await pub("/api/enrollments", { sectionId: section.id }, 409);
await pub("/api/users/me", { name: name + " Junior" }, 200, "PATCH");
await pub("/api/auth/logout", {});
await pub("/api/users/me", null, 401);
console.log(base, count, "HTTP checks passed");
