import Brand from "@/components/brand";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="wrap">
        <Brand />
        <nav>
          {["About", "Services", "FAQ", "Contact"].map((s) => (
            <Link key={s} href={"/" + s.toLowerCase()}>
              {s}
            </Link>
          ))}
        </nav>
        <Link className="btn" href="/login">
          Sign in <ArrowUpRight size={17} />
        </Link>
      </header>
      <main>{children}</main>
      <footer className="wrap">
        <Brand />
        <span>University Management System</span>
        <Link href="/contact">Registrar’s office ↗</Link>
      </footer>
    </div>
  );
}
