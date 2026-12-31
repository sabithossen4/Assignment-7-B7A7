"use client";
import { useData, Section, Enrollment, Exam, day } from "@/lib/api";
import { Table, Empty, Loading, Stats, SectionInfo, useView } from "./common";
import { Action, date, text, num } from "./forms";
function Workspace({ mode }: { mode: string }) {
  const { data } = useData<Section[]>("sections"),
    { params, update } = useView();
  if (!data) return <Loading />;
  const s = data.find((a) => a.id === params.get("section")) || data[0];
  if (!s) return <Empty>No sections assigned.</Empty>;
  return (
    <>
      <div className="actions">
        {data.map((a) => (
          <button
            className={s.id === a.id ? "btn" : "outlinebtn"}
            key={a.id}
            onClick={() => update({ section: a.id })}
          >
            {a.course.code} · {a.semester.name} · {a.label}
          </button>
        ))}
      </div>
      <div className="panel">
        <SectionInfo s={s} />
        {s.publishedAt && <p>Published · grading locked</p>}
      </div>
      {mode === "report" ? (
        <Report s={s} />
      ) : (
        <Roster key={s.id} s={s} exams={mode === "exam"} />
      )}
    </>
  );
}
function Report({ s }: { s: Section }) {
  const { data: r } = useData<{
    grades: {
      _avg: { score: number | null; points: number | null };
      _count: number;
    };
    recorded: number;
    present: number;
  }>("sections/" + s.id + "/report");
  return r ? (
    <Stats
      values={[
        ["Students", r.grades._count],
        ["Attendance", r.present + " / " + r.recorded],
        ["Mean score", r.grades._avg.score?.toFixed(2) ?? "Pending"],
        ["Grade points", r.grades._avg.points?.toFixed(2) ?? "Pending"],
      ]}
    />
  ) : (
    <Loading />
  );
}
function Roster({ s, exams }: { s: Section; exams: boolean }) {
  const path = "sections/" + s.id,
    { data: r } = useData<Enrollment[]>(path + "/roster"),
    { data: e } = useData<Exam[]>(exams ? path + "/exams" : "");
  if (!r) return <Loading />;
  if (!exams)
    return (
      <Table
        heads={["Student", "Recorded dates", "Attendance"]}
        rows={r.map((a) => [
          a.student.name,
          a.attendance.map((x) => (
            <p key={x.date}>
              {day(x.date)} · {x.present ? "Present" : "Absent"}
            </p>
          )),
          s.publishedAt ? (
            "Locked"
          ) : (
            <div key={a.id} className="actions">
              {["Present", "Absent"].map((v, i) => (
                <Action
                  key={v}
                  label={v}
                  path={path + "/attendance"}
                  method="PUT"
                  fields={[date("date", "Class date (UTC)", false)]}
                  map={(b) => ({ ...b, enrollmentId: a.id, present: !i })}
                  hint={a.student.name}
                />
              ))}
            </div>
          ),
        ])}
      />
    );
  if (!e) return <Loading />;
  return (
    <>
      {!s.publishedAt && (
        <div className="actions">
          <Action
            label="Schedule exam"
            path={path + "/exams"}
            fields={[
              text("name", "Exam title"),
              date("date", "Exam date and time"),
              num("maximum", "Maximum marks", 1, 1000),
            ]}
            map={(v) => ({
              ...v,
              date: new Date(v.date).toISOString(),
              maximum: +v.maximum,
            })}
          />
          <Action
            label="Publish results"
            path={path + "/publish"}
            hint="This permanently locks grade entry for the whole section. Confirm all marks first."
          />
        </div>
      )}
      {!e.length && <Empty>No exams scheduled.</Empty>}
      {e.map((x) => (
        <article className="panel" key={x.id}>
          <h2>{x.name}</h2>
          <p>
            {new Date(x.date).toLocaleString()} · {x.maximum} marks
          </p>
          <Table
            heads={["Student", "Score", "Grade entry"]}
            rows={r.map((a) => [
              a.student.name,
              a.results.find((v) => v.examId === x.id)?.marks ?? "Pending",
              s.publishedAt ? (
                "Locked"
              ) : (
                <Action
                  key={a.id}
                  label="Enter marks"
                  path={"exams/" + x.id + "/results"}
                  method="PUT"
                  fields={[num("marks", "Marks", 0, x.maximum)]}
                  map={(v) => ({ marks: +v.marks, enrollmentId: a.id })}
                  hint={a.student.name}
                />
              ),
            ])}
          />
        </article>
      ))}
    </>
  );
}
export function Attendance() {
  return <Workspace mode="attendance" />;
}
export function Exams() {
  return <Workspace mode="exam" />;
}
export function Reports() {
  return <Workspace mode="report" />;
}
