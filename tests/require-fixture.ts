export function requireFixture<T>(value: T): NonNullable<T> {
  if (value === null || value === undefined) {
    throw new Error(`Expected a fixture value, received ${String(value)}`)
  }
  return value
}
