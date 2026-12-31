"use client";
import { Form, text, email, password } from "./forms";
import Link from "next/link";
import { api } from "@/lib/api";
import { roles } from "@/lib/session";
import { useState } from "react";
import { toast } from "sonner";
import { Landmark, GraduationCap, Presentation } from "lucide-react";
export function Auth({
  signup = false,
  selected,
}: {
  signup?: boolean;
  selected?: string;
}) {
  const [busy, set] = useState("");
  async function login(path: string, data: unknown) {
    const user = await api<{ role: string }>(path, "POST", data);
    location.replace("/" + user.role);
  }
  return (
    <section className="wrap auth">
      <div>
        <small>{signup ? "Student registration" : "Campus access"}</small>
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <Form
          fields={
            signup
              ? [text("name", "Full name"), email, password]
              : [email, password]
          }
          label={signup ? "Create account" : "Sign in"}
          submit={async (v) => {
            if (signup) {
              await api("auth/register", "POST", v);
              toast.success("Student account created");
            }
            await login("auth/login", { email: v.email, password: v.password });
          }}
        />
        <Link className="textlink" href={signup ? "/login" : "/register"}>
          {signup
            ? "Already registered? Sign in"
            : "New student? Create an account"}
        </Link>
      </div>
      <aside>
        {signup ? (
          <>
            <h2>What comes next?</h2>
            <p>
              Contact the registrar to join your program. Once assigned, you can
              choose a section during registration.
            </p>
            <Link href="/contact" className="textlink">
              Contact registrar →
            </Link>
          </>
        ) : (
          <>
            <h2>Quick demo login</h2>
            <p>
              Choose a role to enter its shared demo workspace. Use test
              information only.
            </p>
            {roles.map((role, i) => {
              const Icon = [Landmark, GraduationCap, Presentation][i];
              return (
                <button
                  className={"demo " + (selected === role ? "chosen" : "")}
                  disabled={!!busy}
                  key={role}
                  onClick={async () => {
                    try {
                      set(role);
                      await login("demo", { role });
                    } catch (e) {
                      toast.error((e as Error).message);
                      set("");
                    }
                  }}
                >
                  <Icon />
                  {busy === role ? "Signing in…" : "Sign in as " + role}
                  <span>→</span>
                </button>
              );
            })}
          </>
        )}
      </aside>
    </section>
  );
}
