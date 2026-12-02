export function FieldBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute inset-0 bg-[#163828]" />
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, #1f5a3c 0px, #1f5a3c 42px, #1a4e34 42px, #1a4e34 84px)",
        }}
      />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 180" preserveAspectRatio="xMidYMid slice">
        <rect x="6" y="8" width="88" height="164" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.7" />
        <line x1="6" y1="90" x2="94" y2="90" stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" />
        <circle cx="50" cy="90" r="12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.6" />
        <circle cx="50" cy="90" r="0.8" fill="rgba(255,255,255,0.35)" />
        <rect x="28" y="8" width="44" height="22" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.55" />
        <rect x="36" y="8" width="28" height="10" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.55" />
        <rect x="28" y="150" width="44" height="22" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.55" />
        <rect x="36" y="162" width="28" height="10" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.55" />
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/45" />
    </div>
  );
}
