export const menus = {
  admin: [
    "Overview",
    "Directory",
    "Programs",
    "Courses",
    "Terms",
    "Sections",
    "Fees",
    "Payments",
    "Audit log",
    "Profile",
  ],
  student: [
    "Overview",
    "Registration",
    "My classes",
    "Transcript",
    "Fees",
    "Payments",
    "Profile",
  ],
  instructor: [
    "Overview",
    "Sections",
    "Attendance",
    "Exams",
    "Reports",
    "Profile",
  ],
} as const;
export const slug = (s: string) =>
  s === "Overview" ? "" : "/" + s.toLowerCase().replaceAll(" ", "-");
