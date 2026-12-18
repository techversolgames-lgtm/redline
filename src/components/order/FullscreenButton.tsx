export function FullscreenButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Open a larger 3D preview with all order options"
      aria-label="Open larger 3D preview"
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#d9d3c8] bg-white px-3 py-1.5 text-xs text-[#222] shadow-sm hover:bg-[#faf8f5] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4" />
      </svg>
      Larger preview
    </button>
  );
}
