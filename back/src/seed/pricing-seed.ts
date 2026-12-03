export const SIZES = ['envelope', 'XXS', 'XS', 'S', 'M', 'L'] as const;

export const PRICING_SEED: Array<{ destination: string; package_size: string; price: number }> = (
  [
    ['Tarapoto', 8, 8, 10, 12, 17, 22],
    ['Pucallpa', 8, 8, 10, 12, 14, 18],
    ['Ayacucho', 8, 8, 10, 12, 14, 16],
    ['Pichari', 8, 8, 10, 12, 16, 20],
    ['San Francisco', 8, 8, 10, 12, 16, 20],
    ['Cajamarca', 8, 8, 10, 12, 14, 18],
  ] as Array<[string, ...number[]]>
).flatMap(([dest, ...prices]) =>
  SIZES.map((size, i) => ({
    destination: dest,
    package_size: size,
    price: prices[i],
  })),
);
