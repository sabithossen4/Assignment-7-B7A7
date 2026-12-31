import Stripe from "stripe";
import { createHmac } from "node:crypto";
import {
  db,
  z,
  id,
  name,
  check,
  Actor,
  Problem,
  audit,
  serial,
  env,
} from "../core";
export const fee = z.strictObject({
  studentId: id,
  semesterId: id,
  description: name,
  amountCents: z.number().int().min(50).max(99999999),
});
export function charge(a: Actor, input: z.infer<typeof fee>) {
  return serial(async (tx) => {
    await tx.user.findFirstOrThrow({
      where: { id: input.studentId, role: "STUDENT", active: true },
    });
    const record = await tx.fee.create({ data: input });
    await audit(tx, a.id, "ISSUE_FEE", record.id);
    return record;
  });
}
function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  check(
    key?.startsWith("sk_test_"),
    503,
    "Stripe sandbox credentials required",
  );
  return new Stripe(key!, { timeout: 10000, maxNetworkRetries: 1 });
}
function sign(id: string) {
  return createHmac("sha256", env.JWT_SECRET)
    .update("checkout:" + id)
    .digest("hex");
}
export async function checkout(studentId: string, feeId: string) {
  const client = stripe();
  const { fee, payment } = await serial(async (tx) => {
    const fee = await tx.fee.findFirstOrThrow({
      where: { id: feeId, studentId },
    });
    check(!fee.paidAt, 409, "Fee already paid");
    const pending = await tx.payment.findFirst({
      where: { feeId, state: "PENDING" },
    });
    const payment = pending ?? (await tx.payment.create({ data: { feeId } }));
    return { fee, payment };
  });
  const base = process.env.FRONTEND_URL + "/payment/";
  const meta = { feeId, paymentId: payment.id, studentId };
  const session = payment.sessionId
    ? await client.checkout.sessions.retrieve(payment.sessionId)
    : await client.checkout.sessions.create(
        {
          mode: "payment",
          allowed_payment_method_types: ["card"],
          client_reference_id: payment.id,
          metadata: meta,
          adaptive_pricing: { enabled: false },
          payment_intent_data: { metadata: meta },
          line_items: [
            {
              quantity: 1,
              price_data: {
                unit_amount: fee.amountCents,
                currency: "usd",
                product_data: { name: fee.description },
              },
            },
          ],
          success_url:
            base +
            "success?id=" +
            payment.id +
            "&session_id={CHECKOUT_SESSION_ID}",
          cancel_url:
            base + "cancel?id=" + payment.id + "&proof=" + sign(payment.id),
        },
        { idempotencyKey: "campus7-" + payment.id },
      );
  check(
    !session.livemode && session.amount_total === fee.amountCents,
    409,
    "Unexpected checkout",
  );
  await db.payment.update({
    where: { id: payment.id },
    data: { sessionId: session.id },
  });
  if (session.status !== "open") return verify(payment.id, studentId);
  return {
    paymentId: payment.id,
    amountCents: fee.amountCents,
    checkoutUrl: session.url,
    state: "PENDING",
  };
}
export async function verify(
  paymentId: string,
  studentId?: string,
  sessionId?: string,
  cancel = false,
  failed = false,
) {
  const p = await db.payment.findFirstOrThrow({
    where: { id: paymentId, fee: { studentId } },
    include: { fee: true },
  });
  check(
    p.sessionId && (!sessionId || p.sessionId === sessionId),
    409,
    "Checkout reference mismatch",
  );
  const client = stripe();
  let session = await client.checkout.sessions.retrieve(p.sessionId);
  check(
    !session.livemode &&
      session.mode === "payment" &&
      session.currency === "usd" &&
      session.amount_total === p.fee.amountCents &&
      session.client_reference_id === paymentId &&
      session.metadata?.feeId === p.feeId &&
      session.metadata.studentId === p.fee.studentId,
    409,
    "Checkout validation failed",
  );
  if (cancel && session.status === "open")
    session = await client.checkout.sessions.expire(session.id);
  const paid =
    session.status === "complete" && session.payment_status === "paid";
  const state = paid
    ? "PAID"
    : session.status === "expired"
      ? "CANCELLED"
      : failed && session.status === "complete"
        ? "FAILED"
        : "PENDING";
  return serial(async (tx) => {
    const row = await tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
    });
    if (row.state === state || row.state === "PAID")
      return { id: paymentId, state: row.state };
    check(row.state === "PENDING", 409, "Payment already closed");
    if (paid)
      check(
        (
          await tx.fee.updateMany({
            where: { id: p.feeId, paidAt: null },
            data: { paidAt: new Date() },
          })
        ).count,
        409,
        "Fee already paid",
      );
    await audit(tx, studentId ?? null, "PAYMENT_" + state, paymentId);
    return tx.payment.update({
      where: { id: paymentId },
      data: { state },
      select: { id: true, state: true },
    });
  });
}
export function cancel(id: string, proof: string) {
  check(sign(id) === proof, 403, "Invalid cancellation link");
  return verify(id, undefined, undefined, true);
}
export async function webhook(raw: Buffer, signature: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  check(secret?.startsWith("whsec_"), 503, "Webhook not configured");
  const client = stripe();
  let event: Stripe.Event;
  try {
    event = client.webhooks.constructEvent(raw, signature, secret!);
  } catch {
    throw new Problem(400, "Invalid Stripe signature");
  }
  check(!event.livemode, 400, "Sandbox only");
  if (event.type === "payment_intent.payment_failed") {
    const ref = event.data.object.metadata.paymentId;
    if (ref && (await db.payment.findUnique({ where: { id: ref } })))
      await audit(db, null, "CARD_DECLINED", ref);
    return { received: true };
  }
  if (
    [
      "checkout.session.completed",
      "checkout.session.expired",
      "checkout.session.async_payment_failed",
      "checkout.session.async_payment_succeeded",
    ].includes(event.type)
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (
      session.metadata?.paymentId &&
      (await db.payment.findFirst({
        where: { id: session.metadata.paymentId, sessionId: session.id },
      }))
    )
      await verify(
        session.metadata.paymentId,
        undefined,
        session.id,
        false,
        event.type.endsWith("failed"),
      );
  }
  return { received: true };
}
