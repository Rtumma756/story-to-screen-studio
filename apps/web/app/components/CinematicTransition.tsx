// CinematicTransition — the Phase 4 cinematic transitions
// (directive §15 B + §16). Two pieces, both real-time and both
// skippable:
//
//   CinematicLink — a link that plays a short "entering the
//     production" sweep (gold panel + title) before navigating.
//     Used for the storyboard → production step and for the
//     landing "Create Your Film" entrance.
//   EntranceMotion — the page-entrance fade/slide for the New Film
//     wizard (the destination of "Create Your Film").
//
// Both are fast (≤ 0.7 s), skippable (tap anywhere / Skip button),
// and reduced-motion safe: when reduced motion is on, there is no
// overlay and no slide — navigation and render happen at once, and
// the poster/static tier is used instead.
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

function readReducedMotion(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.reduceMotion === "true";
}

function TransitionOverlay({ label, onSkip }: { label: string; onSkip: () => void }) {
  return (
    <motion.div
      className="cinematic-overlay"
      role="status"
      aria-label={label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onSkip}
    >
      <motion.div
        className="cinematic-sweep"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.55, ease: [0.7, 0, 0.3, 1] }}
      />
      <div className="cinematic-overlay-text">
        <div className="cinematic-clapper">🎬</div>
        <p>{label}</p>
        <button className="linkbtn" type="button" onClick={onSkip}>
          Skip →
        </button>
      </div>
    </motion.div>
  );
}

export function CinematicLink({
  href,
  label,
  children,
  className,
}: {
  href: string;
  /** Short line shown on the overlay, e.g. "Entering the production…". */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function go() {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    router.push(href);
  }

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    if (leaving) return;
    if (readReducedMotion()) {
      go();
      return;
    }
    setLeaving(true);
    timer.current = window.setTimeout(go, 650);
  }

  return (
    <>
      <a href={href} className={className} onClick={onClick} aria-label={`${typeof children === "string" ? children : "Continue"} — ${label}`}>
        {children}
      </a>
      {leaving ? <TransitionOverlay label={label} onSkip={go} /> : null}
    </>
  );
}

export function EntranceMotion({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: "easeOut" }}>
      {children}
    </motion.div>
  );
}
