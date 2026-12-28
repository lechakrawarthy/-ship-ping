import styles from "./PlatformMark.module.css";

export type PreviewPlatform = "x" | "linkedin" | "threads";

/** Scalable marks remain legible in both preview themes and at tab size. */
export default function PlatformMark({ platform }: { platform: PreviewPlatform }) {
  return (
    <svg className={styles.mark} data-platform={platform} viewBox="0 0 24 24" aria-hidden="true">
      {platform === "x" ? (
        <path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l7.3-8.5L1.8 2h6.5l4.4 6.6L18.9 2ZM17.8 20h1.7L7.3 3.9H5.5L17.8 20Z" />
      ) : platform === "linkedin" ? (
        <>
          <rect width="24" height="24" rx="3" fill="#0a66c2" />
          <path fill="#fff" d="M5 9h3v10H5V9Zm1.5-4.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM10.3 9h2.9v1.4h.1c.4-.8 1.4-1.7 3-1.7 3.2 0 3.8 2.1 3.8 4.8V19h-3v-4.9c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7v5h-3.1V9Z" />
        </>
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.7 8.1C18.8 4.5 16.3 2.5 12 2.5 6.4 2.5 3.5 6.2 3.5 12c0 5.9 3.1 9.5 8.6 9.5 4.9 0 8.4-2.8 8.4-6.5 0-3.6-3.1-5.6-7.4-5.6-3.5 0-5.4 1.4-5.4 3.7 0 2 1.5 3.3 3.7 3.3 3.2 0 4.6-2.3 4.4-5.9-.2-3.2-1.7-4.8-4.1-4.8-1.6 0-2.9.7-3.8 2" />
        </g>
      )}
    </svg>
  );
}
