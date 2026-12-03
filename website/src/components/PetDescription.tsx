'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './Cards.module.css';

// A pet card's description, cut to a fixed 3 lines so every card is the same
// height, plus the card's bottom button row. When the text doesn't fit, a
// "View more" button appears at the bottom right and opens the full
// description over the card (the card itself never changes size).
export default function PetDescription({
  name,
  text,
  children,
}: {
  name: string;
  text: string;
  children: React.ReactNode; // the card's main button (Meet Me)
}) {
  const [open, setOpen] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const lessRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Only offer "View more" when the text is actually cut off; re-check when
  // the card changes width (phone rotation, window resize).
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  useEffect(() => {
    if (open) lessRef.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    moreRef.current?.focus();
  }

  return (
    <>
      <p ref={textRef} className={styles.petDescription}>
        {text}
      </p>

      <div className={styles.cardFooter}>
        {children}
        {overflowing && (
          <button
            ref={moreRef}
            type="button"
            className={`btn btnNavy ${styles.viewMore}`}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen(true)}
          >
            View more
          </button>
        )}
      </div>

      {open && (
        <div
          id={panelId}
          className={styles.descPanel}
          role="region"
          aria-label={`About ${name}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <p className={styles.descPanelTitle}>About {name}</p>
          <p className={styles.descPanelText}>{text}</p>
          <button ref={lessRef} type="button" className={`btn btnWhite ${styles.cardButton}`} onClick={close}>
            Show less
          </button>
        </div>
      )}
    </>
  );
}
