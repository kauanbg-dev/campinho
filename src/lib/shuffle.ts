function randomBelow(max: number): number {
  if (max <= 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    throw new Error("Este aparelho não consegue sortear direito.");
  }
  const cap = 0x100000000;
  const limit = Math.floor(cap / max) * max;
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    cryptoObj.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);
  return value % max;
}

export function pickIndex(length: number): number {
  if (length <= 0) throw new Error("Não tem o que sortear.");
  return randomBelow(length);
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomBelow(index + 1);
    const current = copy[index];
    copy[index] = copy[swap] as T;
    copy[swap] = current as T;
  }
  return copy;
}

export function pickOne<T>(items: readonly T[]): T {
  if (items.length === 0) throw new Error("Não tem o que sortear.");
  return items[pickIndex(items.length)] as T;
}

export function pickOther<T>(items: readonly T[], current: T | null | undefined): T {
  if (items.length <= 1) return pickOne(items);
  const pool = current === undefined || current === null ? items : items.filter((item) => item !== current);
  return pickOne(pool.length > 0 ? pool : items);
}
