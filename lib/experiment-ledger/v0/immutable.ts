export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer Item)[]
    ? readonly DeepReadonly<Item>[]
    : T extends object
      ? { readonly [Key in keyof T]: DeepReadonly<T[Key]> }
      : T;

function freezeValue<T>(value: T, seen: WeakSet<object>): DeepReadonly<T> {
  if (value === null || typeof value !== "object") return value as DeepReadonly<T>;
  if (seen.has(value)) return value as DeepReadonly<T>;
  seen.add(value);

  for (const nested of Object.values(value as Record<string, unknown>)) {
    freezeValue(nested, seen);
  }

  return (Object.isFrozen(value) ? value : Object.freeze(value)) as DeepReadonly<T>;
}

export function deepFreeze<T>(value: T): DeepReadonly<T> {
  return freezeValue(value, new WeakSet());
}

function frozenValue(value: unknown, seen: WeakSet<object>): boolean {
  if (value === null || typeof value !== "object") return true;
  if (seen.has(value)) return true;
  seen.add(value);
  return (
    Object.isFrozen(value) &&
    Object.values(value as Record<string, unknown>).every((nested) => frozenValue(nested, seen))
  );
}

export function isDeepFrozen(value: unknown): boolean {
  return frozenValue(value, new WeakSet());
}
