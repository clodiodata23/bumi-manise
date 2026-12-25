const P = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z',
  grid: 'M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z',
  bag: 'M5 8h14l1 12H4ZM8.5 8V7a3.5 3.5 0 0 1 7 0v1',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4ZM4 8l8 4 8-4M12 12v8',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4 4',
  close: 'M6 6l12 12M18 6 6 18',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  back: 'M19 12H5M11 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  chat: 'M4 5h16v11H9l-5 4Z M8 10h8',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  store: 'M4 10v10h16V10M3 10l2-6h14l2 6c-1 2.500-4 2.500-5 0-1 2.500-3 2.500-4 0-1 2.500-3 2.500-4 0-1 2.500-4 2.500-5 0Z',
  truck: 'M2 6h12v10H2ZM14 10h4l4 3v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v9H5a2 2 0 0 1-2-2ZM3 7l12-3v3M16 13h.01',
  alert: 'M12 4 2.500 20h19ZM12 10v4M12 17h.01',
  pin: 'M12 21s7-6.500 7-12A7 7 0 0 0 5 9c0 5.500 7 12 7 12ZM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  heart: 'M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7.200 4.300 4.300 0 0 1 20 9.500C20 15 12 20 12 20Z',
  filter: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20c.8-3.500 3.800-5 7.500-5s6.700 1.500 7.500 5',
  copy: 'M9 9h11v11H9ZM5 15H4V4h11v1',
  image: 'M4 5h16v14H4ZM4 16l5-5 4 4 3-3 4 4M15.500 9h.01',
  down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  lock: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5l11 7-11 7Z',
  check: 'M5 12.5 10 17 19 7',
}
export default function Icon({ name, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  )
}
