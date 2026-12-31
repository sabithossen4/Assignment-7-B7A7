import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  GraduationCap,
  Presentation,
  Landmark,
} from "lucide-react";
export default function Home() {
  return (
    <>
      <section className="wrap hero">
        <div>
          <small>Academic portal</small>
          <h1>
            Your campus,
            <br />
            <em>connected.</em>
          </h1>
          <p>
            Register for courses, manage classes and follow academic progress at
            Alder University.
          </p>
          <div className="actions">
            <Link className="btn" href="/login">
              Open portal <ArrowRight size={18} />
            </Link>
            <Link href="/register" className="textlink">
              Create student account
            </Link>
          </div>
        </div>
        <Image
          src="/campus.svg"
          alt="Illustration of the Alder University clock tower and library"
          width={820}
          height={600}
          priority
        />
      </section>
      <section className="wrap grid gap-4 md:grid-cols-3 pb-16">
        {[GraduationCap, Presentation, Landmark].map((Icon, i) => (
          <Link
            key={i}
            className="tile"
            href={"/login?role=" + ["student", "instructor", "admin"][i]}
          >
            <Icon size={30} />
            <h2>
              {["Students", "Instructors", "Administrators"][i]}{" "}
              <ArrowRight size={20} />
            </h2>
            <p>
              {
                [
                  "Find a section, check grades and pay fees.",
                  "Take attendance and publish results.",
                  "Set up programs and manage enrollment.",
                ][i]
              }
            </p>
          </Link>
        ))}
      </section>
    </>
  );
}
