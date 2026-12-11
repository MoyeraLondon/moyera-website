"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Phones only (CSS): a booking shortcut that appears after the first screen. */
export function RdBookingBar() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > window.innerHeight * 0.8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);
  if (pathname === "/contact") return null;
  return (
    <div className={`rd rd-bookbar${visible ? " is-visible" : ""}`} aria-hidden={!visible || undefined}>
      <Link href="/contact#book" className="rd-btn rd-btn--mint" tabIndex={visible ? undefined : -1}>
        Book a discovery session
      </Link>
    </div>
  );
}
