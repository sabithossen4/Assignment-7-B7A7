import { db, z, Role } from "../src/core";
import bcrypt from "bcryptjs";
async function seed() {
  const config = z
    .object({
      ADMIN_EMAIL: z.email(),
      ADMIN_PASSWORD: z.string().min(16),
      INSTRUCTOR_PASSWORD: z.string().min(16),
      STUDENT_PASSWORD: z.string().min(16),
    })
    .parse(process.env);
  const department = await db.department.upsert({
    where: { name: "Computing" },
    create: { name: "Computing" },
    update: {},
  });
  const spec = { name: "Computer Science", departmentId: department.id };
  const program = await db.program.upsert({
    where: { departmentId_name: spec },
    create: spec,
    update: {},
  });
  async function account(
    email: string,
    role: Role,
    name: string,
    secret: string,
  ) {
    const u = await db.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        role,
        name,
        password: await bcrypt.hash(secret, 12),
        programId: role === "STUDENT" ? program.id : null,
      },
    });
    if (u.role !== role) throw Error("Demo email conflict");
    return u;
  }
  await account(
    config.ADMIN_EMAIL,
    "ADMIN",
    "University Registrar",
    config.ADMIN_PASSWORD,
  );
  const teacher = await account(
    "instructor@campus7.example",
    "INSTRUCTOR",
    "Demo Instructor",
    config.INSTRUCTOR_PASSWORD,
  );
  const student = await account(
    "student@campus7.example",
    "STUDENT",
    "Demo Student",
    config.STUDENT_PASSWORD,
  );
  const course = await db.course.upsert({
    where: { code: "CS101" },
    create: {
      code: "CS101",
      title: "Introduction to Programming",
      credits: 3,
      programId: program.id,
    },
    update: {},
  });
  const day = 86400000,
    now = Date.now();
  for (const current of [true, false]) {
    const name = current ? "Teaching term" : "Registration term";
    const dates = (current ? [-90, -50, -45, 30] : [-7, 21, 30, 140]).map(
      (n) => new Date(now + n * day),
    );
    const semester = await db.semester.upsert({
      where: { name },
      update: {},
      create: {
        name,
        opens: dates[0],
        closes: dates[1],
        start: dates[2],
        end: dates[3],
      },
    });
    const section = {
      semesterId: semester.id,
      courseId: course.id,
      label: "A",
    };
    const row = await db.section.upsert({
      where: { semesterId_courseId_label: section },
      update: {},
      create: {
        ...section,
        capacity: 30,
        instructorId: teacher.id,
        weekday: new Date().getUTCDay() || 7,
        startMinute: 540,
        endMinute: 600,
      },
    });
    if (current) {
      const data = { studentId: student.id, sectionId: row.id };
      await db.enrollment.upsert({
        where: { studentId_sectionId: data },
        update: {},
        create: data,
      });
      // Keep a second section open for manual assessment after the publication test.
      const lab = await db.course.upsert({
        where: { code: "CS102" },
        update: {},
        create: {
          code: "CS102",
          title: "Programming Laboratory",
          credits: 1,
          programId: program.id,
        },
      });
      const labKey = { ...section, courseId: lab.id };
      const labRow = await db.section.upsert({
        where: { semesterId_courseId_label: labKey },
        update: {},
        create: {
          ...labKey,
          capacity: 30,
          instructorId: teacher.id,
          weekday: row.weekday,
          startMinute: 800,
          endMinute: 855,
        },
      });
      const labRegistration = { ...data, sectionId: labRow.id };
      await db.enrollment.upsert({
        where: { studentId_sectionId: labRegistration },
        update: {},
        create: labRegistration,
      });
      const fee = {
        studentId: student.id,
        semesterId: semester.id,
        description: "Laboratory fee",
      };
      await db.fee.upsert({
        where: { studentId_semesterId_description: fee },
        update: {},
        create: { ...fee, amountCents: 2500 },
      });
    } else {
      const fee = {
        studentId: student.id,
        semesterId: semester.id,
        description: "Registration fee",
      };
      await db.fee.upsert({
        where: { studentId_semesterId_description: fee },
        update: {},
        create: { ...fee, amountCents: 1000 },
      });
    }
  }
  console.log("University seed complete");
}
seed()
  .catch((e) => {
    console.error(e.name, e.code);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
