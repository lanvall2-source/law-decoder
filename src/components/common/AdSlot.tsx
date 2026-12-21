"use client";

import { useEffect, useRef } from "react";

interface AdSlotProps {
  slotId?: string;
  format?: "banner" | "rectangle";
  label?: string;
}

const ADSENSE_CLIENT = "ca-pub-6673811107062081";

export function AdSlot({
  slotId,
  format = "banner",
  label = "AD",
}: AdSlotProps) {
  const pushedRef = useRef(false);
  const envSlot = process.env.NEXT_PUBLIC_ADSENSE_SLOT;
  const resolvedSlot = envSlot && /^\d+$/.test(envSlot) ? envSlot : undefined;
  const minHeight = format === "rectangle" ? "250px" : "90px";

  useEffect(() => {
    if (pushedRef.current || typeof window === "undefined") return;
    pushedRef.current = true;
    try {
      const win = window as unknown as { adsbygoogle?: Array<Record<string, unknown>> };
      (win.adsbygoogle = win.adsbygoogle || []).push({});
    } catch {
      // AdSense script may be blocked or still loading.
    }
  }, []);

  return (
    <aside
      aria-label="광고"
      data-ad-slot={slotId || resolvedSlot || "auto"}
      className="print:hidden w-full overflow-hidden rounded-xl border border-slate-200/70 bg-slate-50/40 px-2 py-2 text-center"
    >
      <span className="block text-[10px] font-medium tracking-wider text-slate-400 uppercase mb-1">
        {label}
      </span>
      <ins
        className="adsbygoogle block"
        style={{ display: "block", minHeight }}
        data-ad-client={ADSENSE_CLIENT}
        {...(resolvedSlot ? { "data-ad-slot": resolvedSlot } : {})}
        data-ad-format={format === "rectangle" ? "rectangle" : "auto"}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
