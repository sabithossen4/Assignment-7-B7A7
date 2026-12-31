"use client";
import { useData, Section, Enrollment, Exam, day } from "@/lib/api";
import { Table, Empty, Loading, Stats, SectionInfo } from "./common";
import { Action } from "./forms";
export function Registration() {
  const { data: s } = useData<Section[]>("sections"),
    { data: e } = useData<Enrollment[]>("enrollments");
  if (!s || !e) return <Loading />;
  return s.length ? (
    <>
      {s.map((a) => {
        const status = e.some((r) => r.section.id === a.id)
          ? "Enrolled"
          : a._count.enrollments >= a.capacity
            ? "Full"
            : Date.now() < Date.parse(a.semester.opens) ||
                Date.now() >= Date.parse(a.semester.closes)
              ? "Registration closed"
              : "";
        return (
          <article className="panel" key={a.id}>
            <SectionInfo s={a} />
            <p>
              Registration · {day(a.semester.opens)} to {day(a.semester.closes)}
            </p>
            {status ? (
              <b>{status}</b>
            ) : (
              <Action
                label="Enroll"
                path="enrollments"
                hint={a.course.title + " · " + a.course.credits + " credits"}
                map={() => ({ sectionId: a.id })}
              />
            )}
          </article>
        );
      })}
    </>
  ) : (
    <Empty>
      No sections available. Check your program assignment with the registrar.
    </Empty>
  );
}
function Calendar({ id }: { id: string }) {
  const { data } = useData<Exam[]>("sections/" + id + "/exams");
  return data ? (
    <Table
      heads={["Exam", "Local time", "Maximum"]}
      rows={data.map((a) => [
        a.name,
        new Date(a.date).toLocaleString(),
        a.maximum,
      ])}
    />
  ) : (
    <Loading />
  );
}
export function Myclasses() {
  const { data } = useData<Enrollment[]>("enrollments");
  if (!data) return <Loading />;
  return data.length ? (
    <>
      {data.map((r) => (
        <article className="panel" key={r.id}>
          <SectionInfo s={r.section} />
          <h3>Attendance</h3>
          {r.attendance.length ? (
            r.attendance.map((a) => (
              <p key={a.date}>
                {day(a.date)} · {a.present ? "Present" : "Absent"}
              </p>
            ))
          ) : (
            <p>No attendance entered yet.</p>
          )}
          <h3>Exam schedule</h3>
          <Calendar id={r.section.id} />
        </article>
      ))}
    </>
  ) : (
    <Empty>Choose a class in Registration to get started.</Empty>
  );
}
export function Transcript() {
  const { data } = useData<{
    credits: number;
    gpa: number | null;
    records: Enrollment[];
    semesters: { semester: string; gpa: number; credits: number }[];
  }>("students/me/transcript");
  if (!data) return <Loading />;
  return (
    <>
      <Stats
        values={[
          ["Credits", data.credits],
          ["Cumulative GPA", data.gpa ?? "Pending"],
        ]}
      />
      {data.semesters.map((s) => (
        <p key={s.semester}>
          {s.semester} · {s.gpa} GPA · {s.credits} credits
        </p>
      ))}
      <Table
        heads={["Course", "Term", "Exams", "Score", "Points"]}
        rows={data.records.map((r) => [
          r.section.course.title,
          r.section.semester.name,
          r.results.map((v) => (
            <p key={v.examId}>
              {v.exam.name} · {v.marks}/{v.exam.maximum}
            </p>
          )),
          r.score + "%",
          r.points,
        ])}
      />
    </>
  );
}
