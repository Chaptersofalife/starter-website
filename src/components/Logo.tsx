// ============================================================================
// Chapters of a Life: logo
// ============================================================================
//
// The logo shown at the top of every page, linking to the home page.
// It's an SVG (a drawing rather than a photo), so it stays sharp at any size.
//
//   - public/logo-teal.svg   for light backgrounds (used here)
//   - public/logo-ivory.svg  for dark backgrounds: pass tone="ivory"
//
// To change its size, edit `.logo img` in src/app/globals.css.

import Image from "next/image";
import Link from "next/link";
import { businessName } from "@/lib/site";

type LogoProps = {
  /** "teal" on light backgrounds (default), "ivory" on dark ones. */
  tone?: "teal" | "ivory";
};

export default function Logo({ tone = "teal" }: LogoProps) {
  return (
    <Link href="/" className="logo" aria-label={`${businessName}: home`}>
      {/* The file's own shape is 951 × 180; CSS sets the shown size. */}
      <Image src={`/logo-${tone}.svg`} alt={businessName} width={951} height={180} priority unoptimized />
    </Link>
  );
}
