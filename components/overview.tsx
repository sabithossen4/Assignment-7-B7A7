"use client";
import { useOptions } from "@/lib/api";
import { useData, Section, Enrollment, Fee, money, Person } from "@/lib/api";
import { Role } from "@/lib/session";
import Link from "next/link";
import { Stats, Loading, SectionInfo, Empty } from "./common";
function Admin() {
  const { data: d } = useData<{
    courses: number;
    enrollments: number;
    sections: number;
    collectedCents: number;
    users: { role: string; _count: number }[];
  }>("admin/stats");
  if (!d) return <Loading />;
  return (
    <>
      <Stats
        values={[
          ["Courses", d.courses],
          ["Sections", d.sections],
          ["Enrollments", d.enrollments],
          ["Fees collected", money(d.collectedCents)],
        ]}
      />
      <article className="panel">
        <h2>People by role</h2>
        {d.users.map((u) => (
          <div className="bar" key={u.role}>
            <span>
              {u.role} · {u._count}
            </span>
            <meter
              aria-label={u.role}
              value={u._count}
              max={Math.max(...d.users.map((r) => r._count))}
            />
          </div>
        ))}
        <Link className="textlink" href="/admin/directory">
          Manage directory →
        </Link>
      </article>
    </>
  );
}
function Student() {
  const { data: e } = useData<Enrollment[]>("enrollments"),
    { data: f } = useOptions<Fee>("fees"),
    { data: t } = useData<{ gpa: number | null }>("students/me/transcript");
  if (!e || !f || !t) return <Loading />;
  return (
    <>
      <Stats
        values={[
          ["Enrolled sections", e.length],
          ["Cumulative GPA", t.gpa ?? "Pending"],
          [
            "Unpaid fees",
            money(
              f.filter((a) => !a.paidAt).reduce((n, a) => n + a.amountCents, 0),
            ),
          ],
        ]}
      />
      <div className="actions">
        <Link href="/student/registration" className="btn">
          Find a class →
        </Link>
        <Link className="textlink" href="/student/fees">
          Review fees
        </Link>
      </div>
      <h2 className="mt-8">Class schedule</h2>
      {e.length ? (
        e.map((r) => (
          <article key={r.id} className="panel">
            <SectionInfo s={r.section} />
          </article>
        ))
      ) : (
        <Empty>Register for your first section.</Empty>
      )}
    </>
  );
}
function Teacher() {
  const { data: s } = useData<Section[]>("sections");
  if (!s) return <Loading />;
  return (
    <>
      <Stats
        values={[
          ["Assigned sections", s.length],
          ["Seats filled", s.reduce((n, a) => n + a._count.enrollments, 0)],
          ["Results published", s.filter((a) => a.publishedAt).length],
        ]}
      />
      <Link className="btn" href="/instructor/sections">
        Open rosters →
      </Link>
    </>
  );
}
export function Overview({ role }: { role: Role }) {
  const { data } = useData<Person>("users/me");
  return (
    <>
      <p className="mb-6">Welcome back, {data?.name || "…"}</p>
      {role === "admin" ? (
        <Admin />
      ) : role === "student" ? (
        <Student />
      ) : (
        <Teacher />
      )}
    </>
  );
}
