"use server";

// Starting a payment. The order is saved as "awaiting payment", then the
// organiser is sent to Stripe Checkout. It's only marked as paid when Stripe
// confirms it through the webhook.

import { redirect } from "next/navigation";
import { isBookId } from "@/lib/books";
import { isOpen } from "@/lib/closing";
import { checkOrderForm, type OrderFormState } from "@/lib/order-form";
import {
  BOOK_PRICE_PENCE,
  DELIVERY_PENCE,
  EXTRA_COPY_PENCE,
  PRODUCT_DESCRIPTION,
  PRODUCT_NAME,
  UPGRADE_32_PAGES_PENCE,
  orderTotalPence,
} from "@/lib/orders";
import { requestOrigin } from "@/lib/request-origin";
import { getStripe } from "@/lib/stripe";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CheckoutState = OrderFormState;

export async function startCheckout(bookId: string, _prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  // Check the answers (the same rules as the admin's complimentary orders).
  const checked = checkOrderForm(formData);
  if (!checked.ok) return checked.state;
  const { values } = checked;
  const { extraCopies, pages, address } = checked.order;

  // Check it's their book, and that it's closed (ready to order).
  if (!isBookId(bookId)) return { values, error: "We couldn't find this book." };
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user?.email) redirect("/login");
  const { data: book } = await supabase
    .from("books")
    .select("id, full_name, closes_on, closed_at")
    .eq("id", bookId)
    .maybeSingle();
  if (!book) return { values, error: "We couldn't find this book." };
  if (isOpen({ closesOn: book.closes_on, closedAt: book.closed_at })) {
    return { values, error: "Please close the book to new memories before ordering." };
  }

  const stripe = getStripe();
  const admin = getAdminClient();
  if (!stripe || !admin) {
    return { values, error: "Payments aren't available just now. Please try again later." };
  }

  // Save the order as "awaiting payment". The price is worked out here, on
  // the server, so it can't be changed in the browser.
  const amount = orderTotalPence({ extraCopies, pages });
  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      book_id: book.id,
      organiser_id: user.id,
      organiser_email: user.email,
      book_name: book.full_name,
      extra_copies: extraCopies,
      total_copies: extraCopies + 1,
      amount_pence: amount,
      page_count: pages,
      delivery_pence: DELIVERY_PENCE,
      currency: "gbp",
      ...address,
    })
    .select("id")
    .single();
  if (orderError || !order) {
    console.error("Saving order failed:", orderError?.code, orderError?.message);
    return { values, error: "Sorry, your order couldn't be started. Please try again." };
  }

  // Send them to Stripe Checkout.
  const origin = await requestOrigin();
  let checkoutUrl: string | null = null;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      // Cards only. Apple Pay and Google Pay are card wallets, so they appear
      // on devices that support them (once turned on in Stripe's settings).
      allowed_payment_method_types: ["card"],
      customer_email: user.email,
      client_reference_id: order.id,
      metadata: { order_id: order.id, book_id: book.id, pages: String(pages) },
      payment_intent_data: {
        description: `${PRODUCT_NAME} for ${book.full_name}`,
        metadata: { order_id: order.id, book_id: book.id },
      },
      locale: "en-GB",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "gbp",
            unit_amount: BOOK_PRICE_PENCE,
            product_data: { name: `${PRODUCT_NAME} (24 pages): ${book.full_name}`, description: PRODUCT_DESCRIPTION },
          },
        },
        ...(pages === 32
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: "gbp",
                  unit_amount: UPGRADE_32_PAGES_PENCE,
                  product_data: { name: "Upgrade to 32 pages", description: "Eight more pages for memories and photographs." },
                },
              },
            ]
          : []),
        ...(extraCopies > 0
          ? [
              {
                quantity: extraCopies,
                price_data: {
                  currency: "gbp",
                  unit_amount: EXTRA_COPY_PENCE,
                  product_data: {
                    name: "Extra copy",
                    description: "An additional copy of the same book, delivered to the same address.",
                  },
                },
              },
            ]
          : []),
        // Delivery as its own line, so it's clear on the payment page and receipt.
        {
          quantity: 1,
          price_data: {
            currency: "gbp",
            unit_amount: DELIVERY_PENCE,
            product_data: { name: "UK tracked delivery", description: "One delivery address in the UK." },
          },
        },
      ],
      success_url: `${origin}/my-books/${book.id}/order/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/my-books/${book.id}/order?cancelled=1`,
    });
    await admin.from("orders").update({ stripe_checkout_session_id: session.id }).eq("id", order.id);
    checkoutUrl = session.url;
  } catch (e) {
    console.error("Creating Stripe Checkout failed:", e);
    await admin.from("orders").update({ status: "payment_failed" }).eq("id", order.id);
  }

  if (!checkoutUrl) {
    return { values, error: "Sorry, we couldn't open the payment page just now. Please try again." };
  }
  redirect(checkoutUrl);
}
