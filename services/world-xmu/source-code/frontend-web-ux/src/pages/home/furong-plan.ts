export const furongHouses = [
  // First and third halls present their arcades to opposite sides of the lake.
  [-570.5, -90.6, Math.PI + 0.19, 117.6, 12.6],
  [-467.6, -251.4, -1.391, 127.4, 13.6],
  [-529.9, -389.1, -0.372, 101.2, 14.1],
  [-413.1, -136.7, -1.22, 100.2, 15.5],
] as const;

// Share the schedule with the optional arcade fittings.
export function arcadeBays(width: number) {
  const section = (width - 33) / 2;
  const count = Math.round(section / 3.83);
  return { count, bay: section / count };
}
