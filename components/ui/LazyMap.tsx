"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A Google Maps embed that is added only when it comes within 400 px of the screen (TTR-2997). The browser's own
 * loading="lazy" starts much earlier on phones: /offices/ loaded all four maps (68 requests, 367 KB) before any
 * scroll. Until then the same box is there, empty, so nothing moves. Without IntersectionObserver it loads at once.
 */
export function LazyMap({ title, src, className }: { title: string; src: string; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return void setShow(true);
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setShow(true);
        io.disconnect();
      }
    }, { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return show ? (
    <iframe title={title} src={src} loading="lazy" className={className} referrerPolicy="no-referrer-when-downgrade" />
  ) : (
    <div ref={box} className={className} aria-hidden="true" />
  );
}
