"use client";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useData, Person, Section, schedule, api } from "@/lib/api";
import Loading from "@/app/loading";
import { Inbox } from "lucide-react";
import { ReactNode } from "react";
import { Form, text, select } from "./forms";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
export { Loading };
export function useView() {
  const params = useSearchParams(),
    router = useRouter(),
    path = usePathname();
  const page = Math.min(
    10000,
    Math.max(1, Math.trunc(Number(params.get("page")) || 1)),
  );
  function update(values: Record<string, string>) {
    const copy = new URLSearchParams(params);
    copy.delete("page");
    for (const [k, v] of Object.entries(values))
      if (v) copy.set(k, v);
      else copy.delete(k);
    router.push(path + "?" + copy.toString(), { scroll: false });
  }
  return { params, update, page, query: "page=" + page + "&limit=10" };
}
export function Pager({ more }: { more: boolean }) {
  const { page, update } = useView();
  return page > 1 || more ? (
    <div className="actions mt-5">
      <button
        className="outlinebtn"
        disabled={page <= 1}
        onClick={() => update({ page: String(page - 1) })}
      >
        Previous
      </button>
      Page {page}
      <button
        className="outlinebtn"
        disabled={!more}
        onClick={() => update({ page: String(page + 1) })}
      >
        Next
      </button>
    </div>
  ) : null;
}
export function Filters({ courses = false }: { courses?: boolean }) {
  const { params, update } = useView();
  const q = {
    ...text(
      "q",
      courses ? "Find by code or title" : "Find by name",
      params.get("q") || "",
    ),
    rule: z
      .string()
      .trim()
      .refine(
        (s) => !s || (s.length >= 2 && s.length <= 120),
        "Enter at least two characters",
      ),
  };
  return (
    <div className="filters">
      <Form
        key={params.toString()}
        label="Apply"
        fields={[
          q,
          ...(courses
            ? [
                select(
                  "sort",
                  "Sort by",
                  ["code", "title", "credits"].map((x) => [x, x]),
                  params.get("sort") || "code",
                ),
                select(
                  "direction",
                  "Order",
                  [
                    ["asc", "Ascending"],
                    ["desc", "Descending"],
                  ],
                  params.get("direction") || "asc",
                ),
              ]
            : [
                select(
                  "role",
                  "Role",
                  ["All", "ADMIN", "STUDENT", "INSTRUCTOR"].map((x) => [x, x]),
                  params.get("role") || "All",
                ),
              ]),
        ]}
        submit={async (v) =>
          update({ ...v, role: v.role === "All" ? "" : v.role })
        }
      />
    </div>
  );
}
export function Empty({
  children = "No records yet.",
}: {
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Inbox />
      {children}
    </div>
  );
}
export function Table({
  heads,
  rows,
}: {
  heads: string[];
  rows: ReactNode[][];
}) {
  return rows.length ? (
    <div className="scroll" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j} data-label={heads[j]}>
                  <div>{v}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty />
  );
}
export function Stats({ values }: { values: [string, ReactNode][] }) {
  return (
    <div className="cards">
      {values.map(([a, b]) => (
        <div className="panel" key={a}>
          <p>{a}</p>
          <strong>{b}</strong>
        </div>
      ))}
    </div>
  );
}
export function SectionInfo({ s }: { s: Section }) {
  return (
    <>
      <h2>
        {s.course.code} · {s.course.title}
      </h2>
      <p>
        {s.semester.name} / {s.label} · {schedule(s)}
      </p>
      <p>
        {s.instructor.name} · {s._count.enrollments} of {s.capacity} seats
        filled
      </p>
    </>
  );
}
export function Profile() {
  const { data: p } = useData<Person>("users/me"),
    cache = useQueryClient();
  if (!p) return <Loading />;
  return (
    <article className="panel">
      <h2>{p.name}</h2>
      <p>
        {p.email} · {p.role}
      </p>
      {p.role === "STUDENT" && (
        <p>
          {p.program?.name || "Contact the registrar for program assignment."}
        </p>
      )}
      <Form
        label="Update profile"
        fields={[text("name", "Display name", p.name)]}
        submit={async (v) => {
          await cache.cancelQueries({ queryKey: ["users/me"] });
          cache.setQueryData(["users/me"], { ...p, ...v });
          try {
            await api("users/me", "PATCH", v);
            toast.success("Profile updated");
          } catch (e) {
            cache.setQueryData(["users/me"], p);
            throw e;
          } finally {
            await cache.invalidateQueries({ queryKey: ["users/me"] });
          }
        }}
      />
    </article>
  );
}
