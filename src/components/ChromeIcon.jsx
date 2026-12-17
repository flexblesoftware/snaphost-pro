export function ChromeIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="10" fill="#FFFFFF" />
      <path
        d="M12 2C15.96 2 19.38 4.3 21.01 7.64H12C9.59 7.64 7.64 9.59 7.64 12C7.64 12.83 7.87 13.61 8.27 14.27L3.76 6.46C5.56 3.77 8.58 2 12 2Z"
        fill="#EA4335"
      />
      <path
        d="M21.01 7.64C21.64 8.95 22 10.43 22 12C22 17.52 17.52 22 12 22L15.77 15.46C16.15 14.81 16.36 14.04 16.36 13.22C16.36 11.46 15.32 9.94 13.82 9.25H21.01V7.64Z"
        fill="#FBBC05"
      />
      <path
        d="M12 22C6.48 22 2 17.52 2 12C2 9.93 2.63 8 3.76 6.46L8.27 14.27C9.03 15.52 10.42 16.36 12 16.36C13.15 16.36 14.2 15.91 14.98 15.18L12 22Z"
        fill="#34A853"
      />
      <circle cx="12" cy="12" r="4.36" fill="#FFFFFF" />
      <circle cx="12" cy="12" r="3.4" fill="#4285F4" />
    </svg>
  );
}
