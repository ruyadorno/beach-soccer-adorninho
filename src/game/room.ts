/**
 * How many bytes to send for so many. Safari keeps the memory of every buffer it has been sent, and uses
 * it again only for another of exactly the same size. Shapes and people give a different size at nearly
 * every batch, so they are sent in a few sizes, each double the one before.
 */
export function roomFor(bytes: number, most: number): number {
  let room = 4096;
  while (room < bytes) room *= 2;
  return Math.min(room, most);
}
