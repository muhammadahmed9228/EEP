import { useState } from "react";

// Muted enough to stay behind the name, different enough to tell neighbours apart.
const tones = ["bg-[#dbe1e8] text-[#2f3f50]", "bg-[#ece2c6] text-[#5a4a16]", "bg-[#d9e3d9] text-[#30493a]", "bg-[#ecdcd2] text-[#673f2d]", "bg-[#2f3d4b] text-[#e6ebf0]"];
const toneOf = (name) => tones[[...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7) % tones.length];

export default function EmployeeAvatar({ name = "", src, size = "h-8 w-8" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (src && src !== failedSrc) {
    return (
      <img
        key={src}
        src={src}
        alt={`${name} profile`}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className={`${size} shrink-0 rounded-lg object-cover`}
      />
    );
  }
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
  return (
    <span
      role="img"
      aria-label={`${name || "Employee"} initials`}
      className={`${size} grid shrink-0 place-items-center rounded-lg text-[11.5px] font-semibold tracking-tight ${toneOf(name)}`}
    >
      {initials}
    </span>
  );
}
