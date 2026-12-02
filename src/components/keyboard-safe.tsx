"use client";

import { useEffect } from "react";

export function KeyboardSafe() {
  useEffect(() => {
    function reveal(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return;
      if (!target.matches("input, select, textarea")) return;
      window.setTimeout(() => {
        target.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
      }, 80);
    }

    function onFocus(event: FocusEvent) {
      reveal(event.target);
    }

    function onResize() {
      const active = document.activeElement;
      reveal(active);
    }

    document.addEventListener("focusin", onFocus);
    window.visualViewport?.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("scroll", onResize);
    return () => {
      document.removeEventListener("focusin", onFocus);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("scroll", onResize);
    };
  }, []);

  return null;
}
