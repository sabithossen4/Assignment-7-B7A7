"use client";
import { useOptions } from "@/lib/api";
import { useData, Named, Person, Course, Term, day } from "@/lib/api";
import { Action, select, num, date, text, password, email } from "./forms";
import { Loading, Table, Pager, useView, Filters } from "./common";
import { z } from "zod";
export const options = (rows?: Named[]) =>
  rows?.map((r) => [r.id, r.name]) || [];
export function Directory() {
  const { page, query, params } = useView();
  const search = new URLSearchParams(query);
  for (const k of ["role", "q"])
    if (params.get(k)) search.set(k, params.get(k)!);
  const { data: users } = useData<Person[]>("admin/users?" + search),
    { data: p } = useData<Named[]>("programs");
  if (!users || !p) return <Loading />;
  return (
    <>
      <Action
        label="Add person"
        path="admin/users"
        fields={[
          text("name", "Full name"),
          email,
          password,
          select("role", "Role", [
            ["STUDENT", "Student"],
            ["INSTRUCTOR", "Instructor"],
          ]),
        ]}
      />
      <Filters key={page} />
      <Table
        heads={["Name", "Role", "Program", "Access"]}
        rows={users.map((u) => [
          <div key={u.id}>
            {u.name}
            <p>{u.email}</p>
          </div>,
          u.role,
          u.role === "STUDENT" ? (
            <Action
              label={
                p.find((a) => a.id === u.programId)?.name || "Assign program"
              }
              path={"admin/users/" + u.id}
              method="PATCH"
              fields={[select("programId", "Program", options(p))]}
              hint="Only students without enrollments can change program."
            />
          ) : (
            "—"
          ),
          u.role === "ADMIN" ||
          ["student@campus7.example", "instructor@campus7.example"].includes(
            u.email,
          ) ? (
            "Protected"
          ) : (
            <Action
              path={"admin/users/" + u.id}
              label={u.active ? "Deactivate" : "Activate"}
              method="PATCH"
              map={() => ({ active: !u.active })}
              hint={u.email}
            />
          ),
        ])}
      />
      <Pager more={users.length === 10} />
    </>
  );
}
export function Programs() {
  const { data } = useData<(Named & { programs: Named[] })[]>("departments");
  if (!data) return <Loading />;
  return (
    <>
      <div className="actions">
        <Action
          label="New department"
          path="departments"
          fields={[text("name", "Department name")]}
        />
        <Action
          label="New program"
          path="programs"
          fields={[
            select("departmentId", "Department", options(data)),
            text("name", "Program name"),
          ]}
        />
      </div>
      <Table
        heads={["Department", "Programs"]}
        rows={data.map((d) => [
          d.name,
          d.programs.map((p) => p.name).join(", ") || "No programs",
        ])}
      />
    </>
  );
}
const courseFields = (c?: Course) => [
  {
    ...text("code", "Code", c?.code),
    rule: z
      .string()
      .regex(
        /^[A-Z][A-Z0-9-]{2,14}$/,
        "Use 3–15 uppercase letters, numbers or dashes, starting with a letter",
      ),
  },
  text("title", "Course title", c?.title),
  num("credits", "Credits", 1, 12, c ? String(c.credits) : ""),
];
export function Courses() {
  const { params, query, page } = useView();
  const search = new URLSearchParams(query);
  for (const k of ["q", "sort", "direction"])
    if (params.get(k)) search.set(k, params.get(k)!);
  const { data: d } = useData<{ total: number; items: Course[] }>(
      "courses?" + search,
    ),
    { data: p } = useData<Named[]>("programs"),
    { data: all } = useOptions<Course>("courses");
  if (!d || !p || !all) return <Loading />;
  const map = (v: Record<string, string>) => ({ ...v, credits: +v.credits });
  return (
    <>
      <Action
        label="Create course"
        path="courses"
        fields={[...courseFields(), select("programId", "Program", options(p))]}
        map={map}
      />
      <Filters courses />
      <p>{d.total} courses</p>
      <Table
        heads={["Code", "Course", "Credits", "Prerequisites", "Manage"]}
        rows={d.items.map((c) => {
          const path = "courses/" + c.id,
            choices = all.filter(
              (v) =>
                v.programId === c.programId &&
                v.id !== c.id &&
                !c.prerequisites.some((r) => r.id === v.id),
            );
          return [
            c.code,
            c.title,
            c.credits,
            c.prerequisites.map((r) => r.code).join(", ") || "None",
            <div key={c.id} className="actions">
              <Action
                label="Edit"
                path={path}
                method="PATCH"
                fields={courseFields(c)}
                map={map}
              />
              {!!choices.length && (
                <Action
                  label="Add prerequisite"
                  path={path + "/prerequisites"}
                  method="PUT"
                  fields={[
                    select(
                      "id",
                      "Course",
                      choices.map((v) => [v.id, v.code]),
                    ),
                  ]}
                  map={(v) => ({
                    courseIds: [...c.prerequisites.map((r) => r.id), v.id],
                  })}
                />
              )}
              {!!c.prerequisites.length && (
                <Action
                  label="Clear prerequisites"
                  path={path + "/prerequisites"}
                  method="PUT"
                  map={() => ({ courseIds: [] })}
                />
              )}
              <Action
                label="Archive"
                method="DELETE"
                path={path}
                hint={
                  "Archive " + c.code + "? Scheduled courses are protected."
                }
              />
            </div>,
          ];
        })}
      />
      <Pager more={d.total > 10 * page} />
    </>
  );
}
export function Terms() {
  const { data } = useData<Term[]>("semesters");
  if (!data) return <Loading />;
  return (
    <>
      <Action
        label="New term"
        path="semesters"
        fields={[
          text("name", "Term name"),
          date("opens", "Registration opens"),
          date("closes", "Registration closes"),
          date("start", "Teaching starts"),
          date("end", "Teaching ends"),
        ]}
        check={(v) =>
          v.opens < v.closes && v.closes <= v.start && v.start < v.end
            ? ""
            : "Registration must precede teaching. Check the date order."
        }
        map={(v) =>
          Object.fromEntries(
            Object.entries(v).map(([k, s]) => [
              k,
              k === "name" ? s : new Date(s).toISOString(),
            ]),
          )
        }
      />
      <Table
        heads={["Term", "Registration (UTC)", "Teaching dates (UTC)"]}
        rows={data.map((t) => [
          t.name,
          day(t.opens) + " – " + day(t.closes),
          day(t.start) + " – " + day(t.end),
        ])}
      />
    </>
  );
}
export function Auditlog() {
  const { query } = useView();
  const { data } = useData<
    { action: string; actorId: string; resource: string; createdAt: string }[]
  >("admin/audit-logs?" + query);
  if (!data) return <Loading />;
  return (
    <>
      <Table
        heads={["Date", "Event", "Actor ID", "Resource"]}
        rows={data.map((a) => [
          new Date(a.createdAt).toLocaleString(),
          a.action,
          a.actorId || "System",
          a.resource,
        ])}
      />
      <Pager more={data.length === 10} />
    </>
  );
}
