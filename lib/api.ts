import { useQuery } from "@tanstack/react-query";
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "x-campus": "1" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const json = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith("auth/") && path !== "demo")
      location.assign("/login");
    throw Error(json.errors?.[0]?.message || json.message || "Request failed");
  }
  return json.data;
}
export function useData<T>(path: string) {
  return useQuery({
    queryKey: [path],
    queryFn: () => api<T>(path),
    enabled: !!path,
    throwOnError: true,
  });
}
export type Person = {
  id: string;
  name: string;
  role: string;
  active: boolean;
  email: string;
  program?: Named;
  programId?: string;
};
export type Named = { id: string; name: string };
export type Course = {
  id: string;
  code: string;
  title: string;
  programId: string;
  credits: number;
  prerequisites: Course[];
};
export type Term = Named & {
  opens: string;
  closes: string;
  start: string;
  end: string;
};
export type Section = {
  id: string;
  label: string;
  course: Course;
  semester: Term;
  weekday: number;
  startMinute: number;
  endMinute: number;
  instructor: Named;
  capacity: number;
  _count: { enrollments: number };
  publishedAt: string | null;
};
export type Exam = Named & { maximum: number; date: string };
export type Enrollment = {
  id: string;
  student: Person;
  section: Section;
  attendance: { date: string; present: boolean }[];
  results: { examId: string; marks: number; exam: Exam }[];
  score: number;
  points: number;
};
export type Fee = {
  id: string;
  studentId: string;
  description: string;
  paidAt: string | null;
  amountCents: number;
};
export type Payment = {
  id: string;
  state: string;
  fee: Fee;
  createdAt: string;
};
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
export const day = (v: string) => v.slice(0, 10);
export const schedule = (s: Section) =>
  ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][s.weekday] +
  " " +
  [s.startMinute, s.endMinute]
    .map(
      (n) =>
        String(Math.floor(n / 60)).padStart(2, "0") +
        ":" +
        String(n % 60).padStart(2, "0"),
    )
    .join("–") +
  " UTC";
export function useOptions<T>(path: string) {
  return useQuery({
    queryKey: [path, "options"],
    enabled: !!path,
    throwOnError: true,
    queryFn: async () => {
      const rows: T[] = [];
      for (let page = 1; page <= 10000; page++) {
        const result = await api<T[] | { items: T[]; total: number }>(
          path + (path.includes("?") ? "&" : "?") + "limit=100&page=" + page,
        );
        const batch = Array.isArray(result) ? result : result.items;
        rows.push(...batch);
        if (
          batch.length < 100 ||
          (!Array.isArray(result) && rows.length >= result.total)
        )
          break;
      }
      return rows;
    },
  });
}
