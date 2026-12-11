type PathSegment = string | number;

/** Splits "products[0].productId" into ["products", 0, "productId"]. */
function parsePath(path: string): PathSegment[] {
  return path
    .split('.')
    .flatMap((part) => part.split(/\[(\d+)\]/).filter((piece) => piece !== ''))
    .map((piece) => (/^\d+$/.test(piece) ? Number(piece) : piece));
}

export function getByPath(source: unknown, path: string): unknown {
  return parsePath(path).reduce<unknown>(
    (current, segment) =>
      current !== null && typeof current === 'object'
        ? (current as Record<PathSegment, unknown>)[segment]
        : undefined,
    source,
  );
}

export function setByPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const segments = parsePath(path);
  let current = target as Record<PathSegment, unknown>;
  segments.forEach((segment, index) => {
    if (index === segments.length - 1) {
      current[segment] = value;
      return;
    }
    if (current[segment] === undefined) {
      current[segment] = typeof segments[index + 1] === 'number' ? [] : {};
    }
    current = current[segment] as Record<PathSegment, unknown>;
  });
}
