/** Landing anchors that the header and the hero link to. */
export const SECTION_IDS = {
  services: 'servicios',
  tracking: 'rastreo',
} as const;

export type Lane = 'agricola' | 'paqueteria' | 'general';

/** Each service has its own page; the landing only introduces them. */
export const SERVICE_PATHS: Record<Lane, string> = {
  agricola: '/cotizar/agricola',
  paqueteria: '/registrar',
  general: '/cotizar/general',
};

export const ABOUT_PATH = '/nosotros';

export const SERVICE_LINKS: Array<{ lane: Lane; to: string; label: string; short: string }> = [
  { lane: 'agricola', to: SERVICE_PATHS.agricola, label: 'Carga agrícola', short: 'Agrícola' },
  { lane: 'paqueteria', to: SERVICE_PATHS.paqueteria, label: 'Paquetería y encomiendas', short: 'Paquetería' },
  { lane: 'general', to: SERVICE_PATHS.general, label: 'Carga general', short: 'General' },
];
