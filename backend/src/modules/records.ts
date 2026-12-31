import {
  id,
  z,
  date,
  name,
  Actor,
  Tx,
  db,
  serial,
  check,
  audit,
  people,
} from "../core";
export const attendance = z.strictObject({
  enrollmentId: id,
  date: z.iso.date().transform((s) => new Date(s)),
  present: z.boolean(),
});
export const exam = z.strictObject({
  name,
  maximum: z.number().int().positive().max(1000),
  date,
});
export const mark = z.strictObject({
  enrollmentId: id,
  marks: z.number().int().nonnegative().max(1000),
});
async function owned(tx: Tx, actor: Actor, sectionId: string, write = true) {
  const section = await tx.section.findUniqueOrThrow({
    where: { id: sectionId },
    include: { semester: true },
  });
  check(
    section.instructorId === actor.id || (!write && actor.role === "ADMIN"),
    403,
    "Not assigned to this section",
  );
  if (write) check(!section.publishedAt, 409, "Academic records are locked");
  return section;
}
export async function roster(a: Actor, sectionId: string) {
  await owned(db, a, sectionId, false);
  return db.enrollment.findMany({
    where: { sectionId },
    include: { student: { select: people }, attendance: true, results: true },
  });
}
export function takeAttendance(
  a: Actor,
  sectionId: string,
  input: z.infer<typeof attendance>,
) {
  return serial(async (tx) => {
    const { semester, weekday } = await owned(tx, a, sectionId);
    const day = input.date.getTime();
    check(
      day <= Date.now() &&
        day + 86400000 > +semester.start &&
        day <= +semester.end &&
        (input.date.getUTCDay() || 7) === weekday,
      400,
      "Expected a scheduled class day in this semester, no later than today",
    );
    await tx.enrollment.findFirstOrThrow({
      where: { id: input.enrollmentId, sectionId },
    });
    const { present, ...key } = input;
    await audit(tx, a.id, "ATTENDANCE " + String(present), input.enrollmentId);
    return tx.attendance.upsert({
      where: { enrollmentId_date: key },
      create: input,
      update: { present },
    });
  });
}
export function addExam(
  a: Actor,
  sectionId: string,
  input: z.infer<typeof exam>,
) {
  return serial(async (tx) => {
    const { semester } = await owned(tx, a, sectionId);
    check(
      input.date >= semester.start && input.date <= semester.end,
      400,
      "Exam must fall in semester",
    );
    return tx.exam.create({ data: { sectionId, ...input } });
  });
}
export async function exams(a: Actor, sectionId: string) {
  if (a.role === "STUDENT")
    check(
      await db.enrollment.findUnique({
        where: { studentId_sectionId: { studentId: a.id, sectionId } },
      }),
      403,
      "Enrollment required",
    );
  else await owned(db, a, sectionId, false);
  return db.exam.findMany({ where: { sectionId }, orderBy: { date: "asc" } });
}
export function grade(a: Actor, examId: string, input: z.infer<typeof mark>) {
  return serial(async (tx) => {
    const e = await tx.exam.findUniqueOrThrow({ where: { id: examId } });
    await owned(tx, a, e.sectionId);
    check(
      e.date <= new Date() && input.marks <= e.maximum,
      400,
      "Check exam date and maximum marks",
    );
    await tx.enrollment.findFirstOrThrow({
      where: { id: input.enrollmentId, sectionId: e.sectionId },
    });
    await audit(
      tx,
      a.id,
      "MARK " + input.marks,
      examId + "/" + input.enrollmentId,
    );
    return tx.result.upsert({
      where: {
        examId_enrollmentId: { examId, enrollmentId: input.enrollmentId },
      },
      create: { examId, ...input },
      update: { marks: input.marks },
    });
  });
}
export const points = (percent: number) =>
  percent >= 90
    ? 4
    : percent >= 80
      ? 3.5
      : percent >= 70
        ? 3
        : percent >= 60
          ? 2.5
          : percent >= 50
            ? 2
            : 0;
export function publish(a: Actor, sectionId: string) {
  return serial(async (tx) => {
    const section = await owned(tx, a, sectionId);
    check(
      new Date() >= section.semester.closes,
      409,
      "Registration still open",
    );
    const exams = await tx.exam.findMany({ where: { sectionId } });
    const rows = await tx.enrollment.findMany({
      where: { sectionId },
      include: { results: true },
    });
    check(
      exams.length &&
        rows.length &&
        rows.every((r) => r.results.length === exams.length),
      409,
      "All students need marks for every exam",
    );
    const maximum = exams.reduce((s, e) => s + e.maximum, 0);
    const scores = rows.map((r) => {
      const percent =
        (r.results.reduce((s, v) => s + v.marks, 0) * 100) / maximum;
      return { id: r.id, score: +percent.toFixed(2), points: points(percent) };
    });
    await tx.$executeRaw`UPDATE "Enrollment" AS e SET score = g.score, points = g.points FROM jsonb_to_recordset(${JSON.stringify(scores)}::jsonb) AS g(id text,score float8,points float8) WHERE e.id=g.id AND e."sectionId"=${sectionId}`;
    await audit(tx, a.id, "PUBLISH", sectionId);
    return tx.section.update({
      where: { id: sectionId },
      data: { publishedAt: new Date() },
    });
  });
}
export async function transcript(studentId: string) {
  const rows = await db.enrollment.findMany({
    where: { studentId, points: { not: null } },
    include: {
      section: { include: { course: true, semester: true } },
      results: { include: { exam: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  let credits = 0,
    weighted = 0;
  const semesters = new Map<string, { credits: number; total: number }>();
  for (const row of rows) {
    const { course, semester } = row.section;
    const entry = semesters.get(semester.name) || { credits: 0, total: 0 };
    const quality = course.credits * row.points!;
    credits += course.credits;
    weighted += quality;
    entry.credits += course.credits;
    entry.total += quality;
    semesters.set(semester.name, entry);
  }
  return {
    credits,
    gpa: credits ? +(weighted / credits).toFixed(2) : null,
    semesters: [...semesters].map(([semester, v]) => ({
      semester,
      credits: v.credits,
      gpa: +(v.total / v.credits).toFixed(2),
    })),
    records: rows,
  };
}
export async function report(a: Actor, sectionId: string) {
  await owned(db, a, sectionId, false);
  const [grades, present, recorded] = await db.$transaction([
    db.enrollment.aggregate({
      where: { sectionId },
      _count: true,
      _avg: { score: true, points: true },
    }),
    db.attendance.count({
      where: { enrollment: { sectionId }, present: true },
    }),
    db.attendance.count({ where: { enrollment: { sectionId } } }),
  ]);
  return { grades, present, recorded };
}
