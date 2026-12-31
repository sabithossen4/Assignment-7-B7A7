"use client";
import { menus, slug } from "@/lib/nav";
import type { Role } from "@/lib/session";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Brand from "./brand";
import { useContext } from "react";
import { Navigation } from "./providers";
import { api, useData, Person } from "@/lib/api";
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  LibraryBig,
  CalendarDays,
  PanelTop,
  ClipboardList,
  Receipt,
  Wallet,
  BookOpen,
  Users,
  UserRound,
  History,
  GraduationCap,
  ChartColumn,
  ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
const icons = {
  Overview: LayoutDashboard,
  Directory: Users,
  Programs: GraduationCap,
  Courses: LibraryBig,
  Terms: CalendarDays,
  Sections: PanelTop,
  Fees: Receipt,
  Payments: Wallet,
  "Audit log": History,
  Profile: UserRound,
  Registration: ClipboardList,
  "My classes": BookOpen,
  Transcript: GraduationCap,
  Attendance: ClipboardCheck,
  Exams: ClipboardList,
  Reports: ChartColumn,
};
export default function Shell({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const { open, toggle } = useContext(Navigation),
    path = usePathname(),
    { data } = useData<Person>("users/me");
  return (
    <div className="workspace">
      <div className="mobile">
        <Brand />
        <button
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <aside className={open ? "shown" : ""}>
        <Brand />
        <small>{role} portal</small>
        <nav>
          {menus[role].map((title) => {
            const href = "/" + role + slug(title),
              Icon = icons[title];
            return (
              <Link
                key={title}
                onClick={() => toggle(false)}
                aria-current={path === href ? "page" : undefined}
                href={href}
              >
                <Icon size={18} />
                {title}
              </Link>
            );
          })}
        </nav>
        <div className="account">
          <Link href={"/" + role + "/profile"} onClick={() => toggle(false)}>
            {data?.name || "Account"}
          </Link>
          <button
            onClick={async () => {
              try {
                await api("auth/logout", "POST", {});
                location.replace("/login");
              } catch {
                toast.error("Sign out failed. Please retry.");
              }
            }}
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
