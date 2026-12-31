"use client";
import { useOptions } from "@/lib/api";
import { Section, Course, Named, Enrollment, useData } from "@/lib/api";
import { Loading, Empty, SectionInfo, Table } from "./common";
import { options } from "./admin";
import { Action, select, text, num } from "./forms";
import { Role } from "@/lib/session";
import Link from "next/link";
import { z } from "zod";
function Roster({ id }: { id: string }) {
  const { data } = useData<Enrollment[]>("sections/" + id + "/roster");
  return data ? (
    <Table
      heads={["Student", "Attendance", "Marks recorded"]}
      rows={data.map((r) => [
        r.student.name,
        r.attendance.filter((a) => a.present).length +
          " / " +
          r.attendance.length,
        r.results.length,
      ])}
    />
  ) : (
    <Loading />
  );
}
function Schedule() {
  const { data: t } = useData<Named[]>("semesters"),
    { data: i } = useOptions<Named>("admin/users?role=INSTRUCTOR"),
    { data: c } = useOptions<Course>("courses");
  if (!t || !i || !c) return <Loading />;
  return (
    <Action
      label="Schedule section"
      path="sections"
      fields={[
        select(
          "courseId",
          "Course",
          c.map((a) => [a.id, a.code + " · " + a.title]),
        ),
        select("semesterId", "Term", options(t)),
        select("instructorId", "Instructor", options(i)),
        {
          ...text("label", "Section label"),
          rule: z.string().trim().min(1).max(30),
        },
        num("capacity", "Seats", 1, 1000),
        select(
          "weekday",
          "Day",
          [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ].map((a, k) => [String(k + 1), a]),
        ),
        num("startMinute", "Start (minutes from midnight UTC)", 0, 1439, "540"),
        num("endMinute", "End (minutes from midnight UTC)", 1, 1440, "600"),
      ]}
      check={(v) =>
        +v.startMinute >= +v.endMinute ? "End must be after start" : ""
      }
      map={(v) => ({
        ...v,
        capacity: +v.capacity,
        weekday: +v.weekday,
        startMinute: +v.startMinute,
        endMinute: +v.endMinute,
      })}
    />
  );
}
export function Sections({ role }: { role: Role }) {
  const { data } = useData<Section[]>("sections"),
    { data: i } = useOptions<Named>(
      role === "admin" ? "admin/users?role=INSTRUCTOR" : "",
    );
  if (!data) return <Loading />;
  return (
    <>
      {role === "admin" && <Schedule />}
      {!data.length && <Empty>No assigned sections yet.</Empty>}
      {data.map((s) => (
        <article key={s.id} className="panel">
          <SectionInfo s={s} />
          {role === "admin" ? (
            <Action
              label="Reassign instructor"
              path={"sections/" + s.id + "/instructor"}
              method="PATCH"
              fields={[select("instructorId", "Instructor", options(i))]}
            />
          ) : (
            <Link
              className="textlink"
              href={"/instructor/exams?section=" + s.id}
            >
              Manage exams →
            </Link>
          )}
          <Roster id={s.id} />
        </article>
      ))}
    </>
  );
}
