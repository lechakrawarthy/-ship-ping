"use client";
import { useEffect, useState } from "react";

function safeUrl(value: string | undefined) {
  const url = (value || "").trim();
  return /^https?:\/\//i.test(url) ? url : "";
}

/** Avatar with initials fallback. Remote images never send a referrer. */
export function AccountAvatar({
  name,
  avatar,
  size = 34,
}: {
  name: string;
  avatar?: string;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  const src = safeUrl(avatar);
  useEffect(() => setBroken(false), [src]);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials = parts.length
    ? (
        parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")
      ).toUpperCase()
    : "?";
  if (src && !broken)
    return (
      <img
        className="social-avatar"
        width={size}
        height={size}
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  return (
    <span
      className="social-avatar social-avatar-fallback"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
