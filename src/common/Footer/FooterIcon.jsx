const paths = {
  call: (
    <path d="M6.6 3.8c.5-.4 1.2-.5 1.8-.2l2 1c.7.4 1 1.2.7 1.9l-.9 2a12.8 12.8 0 0 0 5.3 5.3l2-.9c.7-.3 1.5 0 1.9.7l1 2c.3.6.2 1.3-.2 1.8l-1.1 1.2c-.7.7-1.7 1-2.7.8A18.4 18.4 0 0 1 4.6 7.6c-.2-1 .1-2 .8-2.7l1.2-1.1Z" />
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  location: (
    <>
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  facebook: (
    <path
      fill="currentColor"
      stroke="none"
      d="M13.4 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.2V13H10v8h3.4Z"
    />
  ),
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.7" r=".8" fill="currentColor" stroke="none" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.2L3.5 20l1-4.4a8.2 8.2 0 1 1 15.7-3.8Z" />
      <path d="M8.2 7.7c.2-.4.5-.4.8-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.7c-.2.2-.2.4 0 .6a7 7 0 0 0 2.8 2.5c.2.1.4.1.6-.1l.8-1c.2-.2.4-.3.7-.2l1.7.8c.3.1.4.3.4.5 0 .3-.2 1.2-.8 1.7-.5.5-1.3.8-2.1.6-1-.2-2.3-.8-3.8-2.1a12.4 12.4 0 0 1-2.6-3.2c-.7-1.3-.5-2.5-.1-3.1Z" />
    </>
  ),
  youtube: (
    <>
      <path d="M21.6 7.2a3 3 0 0 0-2.1-2.1C17.7 4.6 12 4.6 12 4.6s-5.7 0-7.5.5a3 3 0 0 0-2.1 2.1A31.2 31.2 0 0 0 2 12a31.2 31.2 0 0 0 .4 4.8 3 3 0 0 0 2.1 2.1c1.8.5 7.5.5 7.5.5s5.7 0 7.5-.5a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 22 12a31.2 31.2 0 0 0-.4-4.8Z" fill="currentColor" stroke="none" />
      <path d="m10 15.4 5.2-3.4L10 8.6v6.8Z" fill="#293B77" stroke="none" />
    </>
  ),
};

export default function FooterIcon({ type, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[type] || null}
    </svg>
  );
}
