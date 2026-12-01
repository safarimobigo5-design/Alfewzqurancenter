export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <path
        d="M8.5 10.5C8.5 9.39543 9.39543 8.5 10.5 8.5H15.2V23.5H10.5C9.39543 23.5 8.5 22.6046 8.5 21.5V10.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.7"
      />
      <path
        d="M23.5 10.5C23.5 9.39543 22.6046 8.5 21.5 8.5H16.8V23.5H21.5C22.6046 23.5 23.5 22.6046 23.5 21.5V10.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.7"
      />
      <path
        d="M11 13.5H13.2M18.8 13.5H21"
        stroke="#99F6E4"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
