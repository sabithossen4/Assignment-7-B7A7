"use client";
import { useOptions } from "@/lib/api";
import { useData, Fee, Payment, Named, money, api } from "@/lib/api";
import { Role } from "@/lib/session";
import { Table, Loading, Pager, useView } from "./common";
import { Action, select, text, num } from "./forms";
import { options } from "./admin";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
export function Fees({ role }: { role: Role }) {
  const admin = role === "admin",
    { query } = useView();
  const { data: f } = useData<Fee[]>("fees?" + query),
    { data: s } = useOptions<Named>(admin ? "admin/users?role=STUDENT" : ""),
    { data: t } = useData<Named[]>(admin ? "semesters" : "");
  if (!f) return <Loading />;
  return (
    <>
      {admin ? (
        <Action
          label="Issue fee"
          path="fees"
          fields={[
            select("studentId", "Student", options(s)),
            select("semesterId", "Term", options(t)),
            text("description", "Description"),
            num("amountCents", "Amount in US cents", 50, 99999999),
          ]}
          map={(v) => ({ ...v, amountCents: +v.amountCents })}
        />
      ) : (
        <p>
          Stripe test mode · Use a test card only. No real money changes hands.
        </p>
      )}
      <Table
        heads={["Fee", ...(admin ? ["Student"] : []), "Amount", "Status"]}
        rows={f.map((a) => [
          a.description,
          ...(admin
            ? [s?.find((v) => v.id === a.studentId)?.name || a.studentId]
            : []),
          money(a.amountCents),
          a.paidAt ? (
            "Paid"
          ) : admin ? (
            "Unpaid"
          ) : (
            <Action
              key={a.id}
              label="Pay with Stripe"
              path={"fees/" + a.id + "/checkout"}
              hint={
                a.description +
                " · " +
                money(a.amountCents) +
                " · Test checkout"
              }
              after={(result) => {
                if (
                  result.checkoutUrl?.startsWith("https://checkout.stripe.com/")
                )
                  location.assign(result.checkoutUrl);
                else if (result.state !== "PAID")
                  throw Error("Checkout closed. Refresh to retry.");
              }}
            />
          ),
        ])}
      />
      <Pager more={f.length === 10} />
    </>
  );
}
export function Payments({ role }: { role: Role }) {
  const { query } = useView(),
    { data } = useData<Payment[]>("payments?" + query);
  if (!data) return <Loading />;
  return (
    <>
      <Table
        heads={["Payment reference", "Date", "Fee", "Amount", "Status"]}
        rows={data.map((a) => [
          a.id,
          new Date(a.createdAt).toLocaleString(),
          a.fee.description,
          money(a.fee.amountCents),
          a.state === "PENDING" && role === "student" ? (
            <Action
              key={a.id}
              label="Verify pending"
              path={"payments/" + a.id + "/verify"}
            />
          ) : (
            a.state
          ),
        ])}
      />
      <Pager more={data.length === 10} />
    </>
  );
}
export function Return({ cancel }: { cancel: boolean }) {
  const { params } = useView(),
    id = params.get("id"),
    token = params.get(cancel ? "proof" : "session_id"),
    cache = useQueryClient();
  const valid =
    !!id &&
    /^[a-f0-9-]{36}$/.test(id) &&
    !!token &&
    (cancel ? /^[0-9a-f]{64}$/ : /^cs_test_[A-Za-z0-9]+$/).test(token);
  const { data, isError, refetch } = useQuery({
    queryKey: ["reconcile", id, cancel, token],
    enabled: valid,
    queryFn: async () => {
      const path = "payments/" + id;
      await api(
        path + (cancel ? "/cancel?proof=" : "/success?session_id=") + token,
      );
      return api<{ state: string }>(path + "/verify", "POST", {});
    },
    refetchInterval: (q) => (q.state.data?.state === "PENDING" ? 5000 : false),
  });
  useEffect(() => {
    if (data)
      cache.invalidateQueries({
        predicate: (q) => /^(payments|fees)/.test(String(q.queryKey[0])),
      });
  }, [cache, data]);
  return (
    <section className="wrap article">
      <small>Stripe test checkout</small>
      <h1>
        {!valid
          ? "Invalid return link"
          : isError
            ? "Verification unavailable"
            : data?.state === "PAID"
              ? "Payment received"
              : data?.state === "CANCELLED"
                ? "Checkout cancelled"
                : data?.state === "FAILED"
                  ? "Payment failed"
                  : "Verifying payment…"}
      </h1>
      {data && (
        <p>
          Reference {id} · {data.state}
        </p>
      )}
      {isError && (
        <button className="outlinebtn" onClick={() => refetch()}>
          Retry verification
        </button>
      )}
      <Link href="/student/fees" className="btn">
        Back to fees
      </Link>
    </section>
  );
}
