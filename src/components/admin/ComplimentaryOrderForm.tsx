"use client";

// Admin only: "Create complimentary order" on a book. Opens a short form
// (pages, copies, delivery address). The order is free (£0), skips Stripe,
// and starts at "Paid – being designed".

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import FormError from "@/components/auth/FormError";
import type { OrderFormState } from "@/lib/order-form";
import { MAX_EXTRA_COPIES, type DeliveryAddress } from "@/lib/orders";

type Props = {
  action: (state: OrderFormState, formData: FormData) => Promise<OrderFormState>;
  /** A suggested delivery name (the organiser's name). */
  defaultName: string;
  /** Shown as a gentle warning, e.g. "This book already has 1 order." */
  notes: string[];
};

export default function ComplimentaryOrderForm({ action, defaultName, notes }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // After it worked: close the form and show the new order on the page.
  const [state, formAction, pending] = useActionState<OrderFormState, FormData>(async (prev, formData) => {
    const result = await action(prev, formData);
    if (result.success) {
      setOpen(false);
      router.refresh();
    }
    return result;
  }, {});
  const errors = state.fieldErrors ?? {};
  const v = state.values;

  const field = (
    name: keyof DeliveryAddress,
    label: string,
    opts: { optional?: boolean; type?: string; defaultValue?: string } = {},
  ) => {
    const id = `comp-${name}`;
    return (
      <div className="field">
        <label htmlFor={id}>
          {label} {opts.optional && <span className="optional">(optional)</span>}
        </label>
        <input
          id={id}
          name={name}
          type={opts.type ?? "text"}
          defaultValue={v?.[name] ?? opts.defaultValue ?? ""}
          required={!opts.optional}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${id}-error` : undefined}
        />
        {errors[name] && (
          <p id={`${id}-error`} className="field-error">
            {errors[name]}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="complimentary-order">
      {state.success && !open && (
        <p className="comp-done" role="status">
          {state.success}
        </p>
      )}

      {!open ? (
        <p>
          <button type="button" className="button button-secondary" onClick={() => setOpen(true)}>
            Create complimentary order
          </button>
        </p>
      ) : (
        <form action={formAction} className="form" noValidate>
          <p className="field-hint">
            A free order: £0, no payment through Stripe. It starts at &ldquo;Paid – being designed&rdquo; and
            follows the normal steps. The organiser is emailed the usual order confirmation, worded as
            complimentary.
          </p>
          {notes.map((note) => (
            <p key={note} className="photo-warning">
              {note}
            </p>
          ))}

          <fieldset className="order-fieldset">
            <legend>The book</legend>
            <div className="field">
              <label htmlFor="comp-pages">Pages</label>
              <select id="comp-pages" name="pages" defaultValue={v?.pages ?? "24"}>
                <option value="24">24 pages</option>
                <option value="32">32 pages</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="comp-copies">Number of copies</label>
              <select id="comp-copies" name="extra_copies" defaultValue={v?.extra_copies ?? "0"}>
                {Array.from({ length: MAX_EXTRA_COPIES + 1 }, (_, n) => (
                  <option key={n} value={n}>
                    {n + 1} {n === 0 ? "copy" : "copies"}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="order-fieldset">
            <legend>Delivery address (UK)</legend>
            {field("delivery_name", "Full name", { defaultValue: defaultName })}
            {field("address_line1", "Address line 1")}
            {field("address_line2", "Address line 2", { optional: true })}
            <div className="field-row">
              {field("town", "Town or city")}
              {field("county", "County", { optional: true })}
            </div>
            {field("postcode", "Postcode")}
            {field("phone", "Phone number", { optional: true, type: "tel" })}
          </fieldset>

          <FormError message={state.error} />

          <div className="comp-actions">
            <button type="submit" className="button" disabled={pending}>
              {pending ? "Creating…" : "Create complimentary order"}
            </button>
            <button type="button" className="button button-secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
