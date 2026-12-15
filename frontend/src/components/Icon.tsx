/** One stroke icon set for the whole product: 24px grid, 1.75 stroke, round joins. */
const PATHS = {
  map: ["m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2z", "M9 3v16m6 2V5"],
  locate: ["M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z", "M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z", "M12 2v2m0 16v2M2 12h2m16 0h2"],
  list: ["M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"],
  frame: ["M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5"],
  pin: ["M20 10c0 5.6-8 12-8 12S4 15.6 4 10a8 8 0 1 1 16 0Z", "M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z"],
  phone: ["M4 3h4l2 5-2.5 2.5a15 15 0 0 0 6 6L16 14l5 2v4q0 2-3 1C10 20 4 14 3 6q-.5-3 1-3Z"],
  external: ["M8 16 20 4M11 4h9v9", "M6 5H4v15h15v-2"],
  home: ["M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"],
  rings: [],
  heart: ["M12 20S2.5 15 2.5 8.5C2.5 3.8 8 1.5 12 6c4-4.5 9.5-2.2 9.5 2.5C21.5 15 12 20 12 20Z", "M6.5 11.5h3L11 9l2 5 1.5-2.5H17"],
  bell: ["M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4v-3M10 20q2 3 4 0M12 1v2"],
  down: ["m6 9 6 6 6-6"],
  prev: ["m15 5-7 7 7 7"],
  folder: ["M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18"],
  calendar: ["M4 6.5h16a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1z", "M8 3.5v5", "M16 3.5v5", "M3 11h18", "M8 15h.2M12 15h.2M16 15h.2"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.5 21a7.5 7.5 0 0 1 15 0"],
  image: ["M4 3.5h16a.5.5 0 0 1 .5.5v16a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z", "M9 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", "m20.5 15-5-5L4 20.5"],
  flag: ["M5.5 21V3.5", "M5.5 4h12l-2.5 4.5 2.5 4.5h-12"],
  users: ["M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M2.5 20.5a6.5 6.5 0 0 1 13 0", "M16 4.6a3.5 3.5 0 0 1 0 6.8", "M18.5 14.6a6.5 6.5 0 0 1 3 5.9"],
  upload: ["M12 15.5V4", "m7 8.5 5-5 5 5", "M4 15.5v3.5a1.5 1.5 0 0 0 1.5 1.5h13a1.5 1.5 0 0 0 1.5-1.5v-3.5"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.5V12l3 2"],
  chart: ["M4 20.5h16", "M6.5 17v-5", "M11.5 17V6.5", "M16.5 17v-8"],
  doctor: ["M6.5 3.5v5a4 4 0 0 0 8 0v-5", "M10.5 12.5v2.5a5 5 0 0 0 10 0v-2", "M20.5 13a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z"],
  building: ["M5 21V4.5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1V21", "M3 21h18", "M9 7.5h1.5", "M13.5 7.5H15", "M9 11.5h1.5", "M13.5 11.5H15", "M10 21v-4.5h4V21"],
  logout: ["M14.5 4H18a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-3.5", "m9.5 16.5-4.5-4.5 4.5-4.5", "M5 12h10"],
  chevron: ["m9.5 6 6 6-6 6"],
  back: ["M19 12H5.5", "m11 6-6 6 6 6"],
  forward: ["M5 12h13.5", "m13 6 6 6-6 6"],
  login: ["M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4", "M3 12h11", "m9 7 5 5-5 5"],
  info: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "M12 11v5", "M12 8h.01"],
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  chat: ["M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-6 3v-3a2 2 0 0 1-1-2Z", "M7 9h10", "M7 13h6"],
  send: ["M20.5 3.5 10 14", "M20.5 3.5 14 20.5l-4-6.5-6.5-4z"],
  doctorVisit: ["M12 21s-7-4.5-7-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 16.5 12 21 12 21z", "M12 10.5v4", "M10 12.5h4"],
  search: ["M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m20.5 20.5-4.5-4.5"],
  file: ["M14 3.5H6.5a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V8z", "M14 3.5V8h4.5", "M8 12h8M8 16h5"],
  question: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.3-2.4 3.8", "M12 17h.01"],
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = "icon" }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === "rings" ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="0.75" fill="currentColor" />
        </>
      ) : (
        PATHS[name].map((d) => <path key={d} d={d} />)
      )}
    </svg>
  );
}
