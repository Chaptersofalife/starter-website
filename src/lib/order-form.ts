// Checks the answers on an order form (pages, extra copies, delivery address).
// Used by the organiser's checkout and by the admin's "complimentary order",
// so both follow exactly the same rules.

import { MAX_EXTRA_COPIES, normalisePostcode, type DeliveryAddress } from "@/lib/orders";

export type OrderFormValues = DeliveryAddress & { extra_copies: string; pages: string };

export type OrderFormState = {
  error?: string;
  /** A message shown after it worked (admin form). */
  success?: string;
  fieldErrors?: Partial<Record<keyof DeliveryAddress, string>>;
  values?: OrderFormValues;
};

export type CheckedOrder = {
  extraCopies: number;
  pages: 24 | 32;
  address: {
    delivery_name: string;
    address_line1: string;
    address_line2: string | null;
    town: string;
    county: string | null;
    postcode: string;
    phone: string | null;
  };
};

const limits: Record<keyof DeliveryAddress, number> = {
  delivery_name: 100,
  address_line1: 120,
  address_line2: 120,
  town: 80,
  county: 80,
  postcode: 10,
  phone: 30,
};

/** Reads and checks the form. Returns either the checked order or what to fix. */
export function checkOrderForm(
  formData: FormData,
): { ok: true; order: CheckedOrder; values: OrderFormValues } | { ok: false; state: OrderFormState } {
  const get = (name: string) => String(formData.get(name) ?? "").trim();
  const values: OrderFormValues = {
    delivery_name: get("delivery_name"),
    address_line1: get("address_line1"),
    address_line2: get("address_line2"),
    town: get("town"),
    county: get("county"),
    postcode: get("postcode"),
    phone: get("phone"),
    extra_copies: get("extra_copies"),
    pages: get("pages"),
  };

  const fieldErrors: OrderFormState["fieldErrors"] = {};
  if (!values.delivery_name) fieldErrors.delivery_name = "Please enter the name for delivery.";
  if (!values.address_line1) fieldErrors.address_line1 = "Please enter the first line of the address.";
  if (!values.town) fieldErrors.town = "Please enter the town or city.";
  const postcode = normalisePostcode(values.postcode);
  if (!values.postcode) fieldErrors.postcode = "Please enter the postcode.";
  else if (!postcode) fieldErrors.postcode = "Please check the postcode. We can only deliver to UK addresses for now.";
  if (values.phone && !/^[+()\d\s-]{7,30}$/.test(values.phone)) fieldErrors.phone = "Please check the phone number.";
  for (const [key, max] of Object.entries(limits) as [keyof DeliveryAddress, number][]) {
    if (!fieldErrors[key] && values[key].length > max) fieldErrors[key] = `Please keep this to ${max} characters or fewer.`;
  }
  const extraCopies = Number(values.extra_copies);
  if (!Number.isInteger(extraCopies) || extraCopies < 0 || extraCopies > MAX_EXTRA_COPIES) {
    return { ok: false, state: { values, error: `Please choose between 0 and ${MAX_EXTRA_COPIES} extra copies.` } };
  }
  if (Object.keys(fieldErrors).length > 0 || !postcode) {
    return { ok: false, state: { values, fieldErrors, error: "Please check the highlighted answers." } };
  }

  return {
    ok: true,
    values,
    order: {
      extraCopies,
      pages: values.pages === "32" ? 32 : 24,
      address: {
        delivery_name: values.delivery_name,
        address_line1: values.address_line1,
        address_line2: values.address_line2 || null,
        town: values.town,
        county: values.county || null,
        postcode,
        phone: values.phone || null,
      },
    },
  };
}
