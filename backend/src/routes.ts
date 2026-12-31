import { route } from "./http";
import {
  db,
  z,
  name,
  id,
  empty,
  paging,
  slice,
  Role,
  check,
  ping,
  invalidate,
} from "./core";
import * as auth from "./modules/auth";
import * as ac from "./modules/academic";
import * as results from "./modules/records";
import * as pay from "./modules/billing";
const { ADMIN, INSTRUCTOR, STUDENT } = Role;
const all = [ADMIN, INSTRUCTOR, STUDENT],
  admin = [ADMIN],
  teacher = [INSTRUCTOR],
  student = [STUDENT],
  staff = [INSTRUCTOR, ADMIN],
  finance = [ADMIN, STUDENT];
const page = z.strictObject(paging);
route("get", "/health", "Check PostgreSQL and Redis", [], empty, async () => {
  await db.$queryRaw`SELECT 1`;
  return {
    database: "ready",
    redis: await ping(),
    google: !!process.env.GOOGLE_CLIENT_ID,
    stripe: !!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_"),
    webhooks: !!process.env.STRIPE_WEBHOOK_SECRET,
  };
});
route(
  "post",
  "/auth/register",
  "Register a student",
  [],
  auth.register,
  (b) => auth.createUser(b),
  201,
);
route(
  "post",
  "/auth/login",
  "Start a session",
  [],
  auth.credentials,
  auth.login,
);
route(
  "post",
  "/auth/refresh-token",
  "Rotate a refresh token",
  [],
  z.strictObject({ refreshToken: z.string().regex(/^[a-f0-9]{96}$/) }),
  (b) => auth.refresh(b.refreshToken),
);
route("post", "/auth/logout", "Revoke all sessions", all, empty, (_, a) =>
  auth.logout(a.id),
);
route("get", "/users/me", "My profile and program", all, empty, (_, a) =>
  db.user.findUniqueOrThrow({
    where: { id: a.id },
    include: { program: true },
  }),
);
route(
  "patch",
  "/users/me",
  "Update my name",
  all,
  z.strictObject({ name }),
  (data, a) => db.user.update({ where: { id: a.id }, data }),
);
route(
  "post",
  "/admin/users",
  "Create instructor or student",
  admin,
  auth.register.extend({ role: z.enum(["INSTRUCTOR", "STUDENT"]) }),
  ({ role, ...b }, a) => auth.createUser(b, role, a.id),
  201,
);
route(
  "get",
  "/admin/users",
  "Search accounts by name and role",
  admin,
  page.extend({ role: z.enum(Role).optional(), q: name.optional() }),
  (b) =>
    db.user.findMany({
      ...slice(b),
      where: { role: b.role, name: { contains: b.q, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
    }),
);
route(
  "patch",
  "/admin/users/:id",
  "Assign program or change account access",
  admin,
  ac.account,
  (b, a, key) => ac.updateAccount(a, key, b),
);
route("get", "/admin/stats", "Academic and fee totals", admin, empty, ac.stats);
route("get", "/admin/audit-logs", "Read critical activity", admin, page, (b) =>
  db.audit.findMany({ ...slice(b), orderBy: { createdAt: "desc" } }),
);
route(
  "post",
  "/departments",
  "Create department",
  admin,
  z.strictObject({ name }),
  (data) => db.department.create({ data }),
  201,
);
route("get", "/departments", "List departments", all, empty, () =>
  db.department.findMany({ include: { programs: true } }),
);
route(
  "post",
  "/programs",
  "Create program",
  admin,
  z.strictObject({ name, departmentId: id }),
  (data) => db.program.create({ data }),
  201,
);
route(
  "get",
  "/programs",
  "List programs",
  all,
  z.strictObject({ departmentId: id.optional() }),
  (where) => db.program.findMany({ where, include: { department: true } }),
);
route(
  "post",
  "/courses",
  "Create course",
  admin,
  ac.course,
  async (data) => {
    const result = await db.course.create({ data });
    await invalidate();
    return result;
  },
  201,
);
route("get", "/courses", "Find active courses", all, ac.list, ac.courses);
route(
  "get",
  "/courses/:id",
  "Read course with prerequisites",
  all,
  empty,
  (_, a, id) =>
    db.course.findFirstOrThrow({
      where: { id, deletedAt: null },
      include: { prerequisites: true },
    }),
);
route(
  "patch",
  "/courses/:id",
  "Edit unscheduled course",
  admin,
  ac.course
    .omit({ programId: true })
    .partial()
    .refine((b) => Object.keys(b).length > 0),
  (b, a, id) => ac.editCourse(a, id, b),
);
route(
  "delete",
  "/courses/:id",
  "Archive unscheduled course",
  admin,
  empty,
  (_, a, id) => ac.editCourse(a, id),
);
route(
  "put",
  "/courses/:id/prerequisites",
  "Replace course prerequisites",
  admin,
  z.strictObject({
    courseIds: z
      .array(id)
      .max(25)
      .refine((v) => new Set(v).size === v.length),
  }),
  (b, a, id) => ac.setRequirements(a, id, b.courseIds),
);
route(
  "post",
  "/semesters",
  "Open a semester calendar",
  admin,
  ac.semester,
  ac.term,
  201,
);
route("get", "/semesters", "List semesters", all, empty, () =>
  db.semester.findMany({ orderBy: { start: "desc" } }),
);
route(
  "post",
  "/sections",
  "Schedule section and assign teacher",
  admin,
  ac.section,
  ac.createSection,
  201,
);
route(
  "get",
  "/sections",
  "My assigned or program sections",
  all,
  z.strictObject({ courseId: id.optional(), semesterId: id.optional() }),
  (b, a) => ac.sections(a, b),
);
route(
  "patch",
  "/sections/:id/instructor",
  "Reassign instructor",
  admin,
  z.strictObject({ instructorId: id }),
  (b, a, id) => ac.assign(a, id, b.instructorId),
);
route(
  "post",
  "/enrollments",
  "Register for a section",
  student,
  z.strictObject({ sectionId: id }),
  (b, a) => ac.enroll(a, b.sectionId),
  201,
);
route(
  "get",
  "/enrollments",
  "My enrollment and attendance history",
  student,
  empty,
  (_, a) =>
    db.enrollment.findMany({
      where: { studentId: a.id },
      include: { section: { include: ac.info }, attendance: true },
    }),
);
route(
  "get",
  "/sections/:id/roster",
  "Section students and marks",
  staff,
  empty,
  (_, a, id) => results.roster(a, id),
);
route(
  "put",
  "/sections/:id/attendance",
  "Record daily attendance",
  teacher,
  results.attendance,
  (b, a, id) => results.takeAttendance(a, id, b),
);
route(
  "post",
  "/sections/:id/exams",
  "Schedule examination",
  teacher,
  results.exam,
  (b, a, id) => results.addExam(a, id, b),
  201,
);
route(
  "get",
  "/sections/:id/exams",
  "View examination schedule",
  all,
  empty,
  (_, a, id) => results.exams(a, id),
);
route(
  "put",
  "/exams/:id/results",
  "Record a mark",
  teacher,
  results.mark,
  (b, a, id) => results.grade(a, id, b),
);
route(
  "post",
  "/sections/:id/publish",
  "Lock and publish complete results",
  teacher,
  empty,
  (_, a, id) => results.publish(a, id),
);
route(
  "get",
  "/sections/:id/report",
  "Section averages and attendance",
  staff,
  empty,
  (_, a, id) => results.report(a, id),
);
route(
  "get",
  "/students/me/transcript",
  "My published results and credit-weighted GPA",
  student,
  empty,
  (_, a) => results.transcript(a.id),
);
route(
  "post",
  "/fees",
  "Issue a fee in USD cents",
  admin,
  pay.fee,
  (b, a) => pay.charge(a, b),
  201,
);
route("get", "/fees", "List fees visible to me", finance, page, (b, a) =>
  db.fee.findMany({
    where: { studentId: a.role === ADMIN ? undefined : a.id },
    ...slice(b),
    orderBy: { id: "asc" },
  }),
);
route(
  "post",
  "/fees/:id/checkout",
  "Start or resume Stripe Checkout",
  student,
  empty,
  (_, a, id) => pay.checkout(a.id, id),
);
route("get", "/payments", "Payment history", finance, page, (b, a) =>
  db.payment.findMany({
    where: { fee: { studentId: a.role === ADMIN ? undefined : a.id } },
    select: { id: true, fee: true, state: true, createdAt: true },
    ...slice(b),
    orderBy: { createdAt: "desc" },
  }),
);
route(
  "post",
  "/payments/:id/verify",
  "Reconcile my payment with Stripe",
  student,
  empty,
  (_, a, id) => pay.verify(id, a.id),
);
route(
  "get",
  "/payments/:id/success",
  "Stripe return and server verification",
  [],
  z.strictObject({ session_id: z.string().regex(/^cs_test_[a-zA-Z0-9]+$/) }),
  (b, a, id) => pay.verify(id, undefined, b.session_id),
);
route(
  "get",
  "/payments/:id/cancel",
  "Expire checkout via signed return link",
  [],
  z.strictObject({ proof: z.string().regex(/^[a-f0-9]{64}$/) }),
  (b, a, id) => pay.cancel(id, b.proof),
);
