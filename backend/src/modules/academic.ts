import {
  z,
  name,
  id,
  date,
  db,
  audit,
  serial,
  check,
  Actor,
  Tx,
  catalog,
  invalidate,
  paging,
  slice,
  people,
  Role,
} from "../core";
export const course = z.strictObject({
  code: z.string().regex(/^[A-Z][A-Z0-9-]{2,14}$/),
  title: name,
  credits: z.number().int().min(1).max(12),
  programId: id,
});
export const list = z.strictObject({
  ...paging,
  q: name.optional(),
  programId: id.optional(),
  sort: z.enum(["title", "code", "credits"]).default("code"),
  direction: z.enum(["asc", "desc"]).default("asc"),
});
export const semester = z.strictObject({
  name,
  opens: date,
  closes: date,
  start: date,
  end: date,
});
export const section = z.strictObject({
  label: z.string().trim().min(1).max(30),
  courseId: id,
  semesterId: id,
  instructorId: id,
  capacity: z.number().int().min(1).max(1000),
  weekday: z.number().int().min(1).max(7),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(1440),
});
export const account = z
  .strictObject({ active: z.boolean().optional(), programId: id.optional() })
  .refine((v) => Object.keys(v).length > 0);
export function updateAccount(
  actor: Actor,
  userId: string,
  input: z.infer<typeof account>,
) {
  return serial(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    check(
      !["student@campus7.example", "instructor@campus7.example"].includes(
        user.email,
      ) || input.active !== false,
      403,
      "Demo accounts must stay active",
    );
    check(user.role !== "ADMIN", 403, "Administrators are protected");
    if (input.programId)
      check(
        user.role === "STUDENT" &&
          !(await tx.enrollment.count({ where: { studentId: userId } })),
        409,
        "Only students without academic history can change program",
      );
    if (input.active === false && user.role === "INSTRUCTOR")
      check(
        !(await tx.section.count({
          where: { instructorId: userId, publishedAt: null },
        })),
        409,
        "Reassign active sections first",
      );
    await tx.session.deleteMany({ where: { userId } });
    await audit(
      tx,
      actor.id,
      "ACCOUNT_UPDATE " + JSON.stringify(input),
      userId,
    );
    return tx.user.update({
      where: { id: userId },
      data: { ...input, version: { increment: 1 } },
    });
  });
}
export async function courses(q: z.infer<typeof list>) {
  return catalog(q, async () => {
    const term = { contains: q.q, mode: "insensitive" as const };
    const where = {
      deletedAt: null,
      programId: q.programId,
      OR: q.q ? [{ code: term }, { title: term }] : undefined,
    };
    const [total, items] = await db.$transaction([
      db.course.count({ where }),
      db.course.findMany({
        where,
        ...slice(q),
        orderBy: [{ [q.sort]: q.direction }, { id: "asc" }],
        include: { prerequisites: true },
      }),
    ]);
    return { total, page: q.page, items };
  });
}
export async function editCourse(
  actor: Actor,
  courseId: string,
  input?: Partial<z.infer<typeof course>>,
) {
  const result = await serial(async (tx) => {
    await tx.course.findFirstOrThrow({
      where: { id: courseId, deletedAt: null },
    });
    check(
      !(await tx.section.count({ where: { courseId } })),
      409,
      "Courses with sections are preserved",
    );
    if (!input)
      check(
        !(await tx.course.count({
          where: { deletedAt: null, prerequisites: { some: { id: courseId } } },
        })),
        409,
        "Course is required elsewhere",
      );
    await audit(
      tx,
      actor.id,
      input ? "COURSE_EDIT" : "COURSE_ARCHIVE",
      courseId,
    );
    return tx.course.update({
      where: { id: courseId },
      data: input || { deletedAt: new Date() },
    });
  });
  await invalidate();
  return result;
}
export async function setRequirements(
  actor: Actor,
  courseId: string,
  ids: string[],
) {
  const result = await serial(async (tx) => {
    const c = await tx.course.findFirstOrThrow({
      where: { id: courseId, deletedAt: null },
    });
    check(
      !(await tx.section.count({ where: { courseId } })),
      409,
      "Prerequisites are locked after scheduling",
    );
    const graph = await tx.course.findMany({
      where: { programId: c.programId, deletedAt: null },
      select: { id: true, prerequisites: { select: { id: true } } },
    });
    const edges = new Map(
      graph.map((v) => [v.id, v.prerequisites.map((p) => p.id)]),
    );
    const stack = [...ids],
      seen = new Set<string>();
    while (stack.length) {
      const key = stack.pop()!;
      check(key !== courseId, 409, "Circular prerequisite");
      if (seen.has(key)) continue;
      const next = edges.get(key);
      check(next, 400, "Prerequisites must belong to this program");
      seen.add(key);
      stack.push(...next);
    }
    await audit(tx, actor.id, "PREREQUISITES", courseId);
    return tx.course.update({
      where: { id: courseId },
      data: { prerequisites: { set: ids.map((id) => ({ id })) } },
      include: { prerequisites: true },
    });
  });
  await invalidate();
  return result;
}
export function term(input: z.infer<typeof semester>) {
  check(
    input.opens < input.closes &&
      input.closes <= input.start &&
      input.start < input.end,
    400,
    "Expected opens < closes <= start < end",
  );
  return db.semester.create({ data: input });
}
async function schedule(
  tx: Tx,
  input: z.infer<typeof section>,
  except?: string,
) {
  check(input.startMinute < input.endMinute, 400, "Invalid class hours");
  const sem = await tx.semester.findUniqueOrThrow({
    where: { id: input.semesterId },
  });
  check(sem.end > new Date(), 409, "Semester ended");
  await tx.user.findFirstOrThrow({
    where: { id: input.instructorId, role: "INSTRUCTOR", active: true },
  });
  await tx.course.findFirstOrThrow({
    where: { id: input.courseId, deletedAt: null },
  });
  const clash = await tx.section.findFirst({
    where: {
      id: except ? { not: except } : undefined,
      instructorId: input.instructorId,
      weekday: input.weekday,
      startMinute: { lt: input.endMinute },
      endMinute: { gt: input.startMinute },
      semester: { start: { lt: sem.end }, end: { gt: sem.start } },
    },
  });
  check(!clash, 409, "Instructor has a conflicting class");
}
export function assign(actor: Actor, sectionId: string, instructorId: string) {
  return serial(async (tx) => {
    const s = await tx.section.findUniqueOrThrow({ where: { id: sectionId } });
    check(!s.publishedAt, 409, "Results published");
    await schedule(tx, { ...s, instructorId }, sectionId);
    await audit(tx, actor.id, "ASSIGN " + instructorId, sectionId);
    return tx.section.update({
      where: { id: sectionId },
      data: { instructorId },
    });
  });
}
export function createSection(input: z.infer<typeof section>) {
  return serial(async (tx) => {
    await schedule(tx, input);
    return tx.section.create({ data: input });
  });
}
export function enroll(actor: Actor, sectionId: string) {
  return serial(async (tx) => {
    const now = new Date();
    const student = await tx.user.findFirstOrThrow({
      where: { id: actor.id, active: true, role: "STUDENT" },
    });
    const s = await tx.section.findUniqueOrThrow({
      where: { id: sectionId },
      include: {
        semester: true,
        course: { include: { prerequisites: true } },
        _count: { select: { enrollments: true } },
      },
    });
    check(student.programId === s.course.programId, 403, "Program mismatch");
    check(
      !s.course.deletedAt &&
        !s.publishedAt &&
        s.semester.opens <= now &&
        now < s.semester.closes,
      409,
      "Registration closed",
    );
    const history = await tx.enrollment.findMany({
      where: { studentId: actor.id },
      include: { section: { include: { semester: true } } },
    });
    check(
      !history.some(
        (e) =>
          e.section.semesterId === s.semesterId &&
          e.section.courseId === s.courseId,
      ),
      409,
      "Already enrolled this semester",
    );
    check(s._count.enrollments < s.capacity, 409, "Section full");
    check(
      !history.some(
        ({ section: t }) =>
          t.semester.start < s.semester.end &&
          t.semester.end > s.semester.start &&
          t.weekday === s.weekday &&
          t.startMinute < s.endMinute &&
          t.endMinute > s.startMinute,
      ),
      409,
      "Class schedule conflict",
    );
    check(
      s.course.prerequisites.every((p) =>
        history.some(
          (e) =>
            e.section.courseId === p.id &&
            e.section.semester.end <= s.semester.start &&
            (e.points ?? 0) > 0,
        ),
      ),
      409,
      "Missing passed prerequisite",
    );
    const row = await tx.enrollment.create({
      data: { studentId: actor.id, sectionId },
    });
    await audit(tx, actor.id, "ENROLL", row.id);
    return row;
  });
}
export const info = {
  course: true,
  semester: true,
  instructor: { select: { id: true, name: true } },
  _count: { select: { enrollments: true } },
};
export function sections(
  a: Actor,
  filters: { semesterId?: string; courseId?: string },
) {
  return db.section.findMany({
    where: {
      ...filters,
      instructorId: a.role === "INSTRUCTOR" ? a.id : undefined,
      course:
        a.role === "STUDENT" ? { programId: a.programId || "none" } : undefined,
    },
    include: info,
    orderBy: { label: "asc" },
  });
}
export async function stats() {
  const [users, courses, sections, enrollments, paid] = await db.$transaction([
    db.user.groupBy({ by: ["role"], orderBy: { role: "asc" }, _count: true }),
    db.course.count({ where: { deletedAt: null } }),
    db.section.count(),
    db.enrollment.count(),
    db.fee.aggregate({
      where: { paidAt: { not: null } },
      _sum: { amountCents: true },
    }),
  ]);
  return {
    users,
    courses,
    sections,
    enrollments,
    collectedCents: paid._sum.amountCents || 0,
  };
}
