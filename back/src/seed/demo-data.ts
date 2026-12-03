import { PRICING_SEED, SIZES } from './pricing-seed';
import { limaDateKey } from '../common/lima-time';

/**
 * Fictitious shipments for local testing. Deterministic: the same seed always
 * yields the same data, so a bug found with it can be reproduced.
 * Every record uses the reserved ".test" domain so it can be told apart and removed.
 */
export const DEMO_EMAIL_DOMAIN = 'demo.zeusexpress.test';

export interface DemoHistory {
  status: string;
  location: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface DemoShipment {
  trackingCode: string;
  senderName: string;
  senderDni: string;
  senderPhone: string;
  senderEmail: string;
  originAddress: string;
  recipientName: string;
  recipientPhone: string;
  destinationCity: string;
  packageSize: string;
  packageWeight: number;
  packageDescription: string | null;
  price: number;
  status: string;
  currentLocation: string | null;
  etaDate: string | null;
  paymentStatus: string;
  paymentDate: Date | null;
  deliveredAt: Date | null;
  createdAt: Date;
  history: DemoHistory[];
}

const FIRST = ['Lucía', 'Carlos', 'Rosa', 'Miguel', 'Elena', 'Jorge', 'Patricia', 'Luis', 'Carmen', 'Diego', 'Sofía', 'Andrés', 'Valeria', 'Raúl', 'Gabriela', 'Héctor'];
const LAST = ['Quispe', 'Huamán', 'Flores', 'Vargas', 'Mendoza', 'Rojas', 'Chávez', 'Torres', 'Salazar', 'Paredes', 'Ramos', 'Castillo', 'Ríos', 'Medina'];
const STREETS = ['Av. Los Pinos', 'Jr. Cusco', 'Av. Arequipa', 'Calle Las Flores', 'Av. La Marina', 'Jr. Huallaga', 'Av. Brasil'];
const ITEMS = ['Documentos de oficina', 'Repuestos de motocicleta', 'Ropa', 'Medicinas (caja sellada)', 'Libros', 'Artesanías', 'Accesorios de celular', null, null];
const WEIGHT_MAX: Record<string, number> = { envelope: 0.4, XXS: 0.25, XS: 0.5, S: 2, M: 5, L: 10 };
const TRANSIT_HOURS: Record<string, number> = { Tarapoto: 52, Pucallpa: 40, Ayacucho: 30, Pichari: 44, 'San Francisco': 48, Cajamarca: 36 };

/** Small, fast, seedable PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

export function generateDemoShipments(count: number, now = new Date(), seed = 20260101): DemoShipment[] {
  const rand = rng(seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const digits = (n: number) => Array.from({ length: n }, () => int(0, 9)).join('');
  const person = () => `${pick(FIRST)} ${pick(LAST)} ${pick(LAST)}`;
  const hours = (h: number) => h * 3_600_000;

  const priceOf = new Map(PRICING_SEED.map((p) => [`${p.destination}|${p.package_size}`, p.price]));
  const cities = [...new Set(PRICING_SEED.map((p) => p.destination))];
  const perDay = new Map<string, number>();

  const items: DemoShipment[] = [];
  for (let i = 0; i < count; i++) {
    // More recent days are busier.
    const ageDays = Math.floor(Math.pow(rand(), 1.6) * 30);
    const createdAt = new Date(now.getTime() - hours(ageDays * 24) - hours(rand() * 10));
    const city = pick(cities);
    const size = pick(SIZES);
    const weight = Math.max(0.05, Math.round(rand() * WEIGHT_MAX[size] * 100) / 100);
    const price = priceOf.get(`${city}|${size}`) ?? 10;

    const sender = person();
    const recipient = person();
    const dayKey = limaDateKey(createdAt).replace(/-/g, '');
    const seq = (perDay.get(dayKey) ?? 0) + 1;
    perDay.set(dayKey, seq);

    const history: DemoHistory[] = [
      { status: 'registered', location: 'Lima - Almacén Central', notes: 'Envío registrado', createdAt },
    ];
    let status = 'registered';
    let currentLocation: string | null = null;
    let etaDate: string | null = null;
    let deliveredAt: Date | null = null;

    const transitHours = TRANSIT_HOURS[city];
    const ageHours = (now.getTime() - createdAt.getTime()) / 3_600_000;
    const roll = rand();

    if (ageHours > 6 && roll < 0.07) {
      status = 'cancelled';
      history.push({
        status,
        location: null,
        notes: `Envío cancelado: ${pick(['Error en la dirección', 'El cliente ya no lo necesita', 'Datos del destinatario incorrectos'])}`,
        createdAt: new Date(createdAt.getTime() + hours(int(1, 5))),
      });
    } else if (ageHours > 7) {
      const departAt = new Date(createdAt.getTime() + hours(int(2, 6)));
      status = 'in_transit';
      currentLocation = `En ruta a ${city}`;
      etaDate = new Date(createdAt.getTime() + hours(transitHours + int(6, 30))).toISOString().slice(0, 10);
      history.push({ status, location: 'Lima - Salida a ruta', notes: null, createdAt: departAt });

      const arriveAt = new Date(departAt.getTime() + hours(transitHours + int(-6, 14)));
      // Some shipments get stuck in transit or at the destination warehouse: they feed the "late" report.
      const stuck = rand() < 0.12;
      if (!stuck && arriveAt <= now) {
        status = 'arrived';
        currentLocation = `Almacén ${city}`;
        history.push({ status, location: currentLocation, notes: null, createdAt: arriveAt });
        const deliverAt = new Date(arriveAt.getTime() + hours(int(2, 20)));
        if (deliverAt <= now) {
          status = 'delivered';
          deliveredAt = deliverAt;
          currentLocation = city;
          history.push({ status, location: city, notes: 'Entregado al destinatario', createdAt: deliverAt });
        }
      } else if (stuck && ageDays > 3) {
        // Past ETA on purpose.
        etaDate = new Date(now.getTime() - hours(int(24, 96))).toISOString().slice(0, 10);
      }
    }

    let paymentStatus = 'cod';
    let paymentDate: Date | null = null;
    if (status === 'delivered' && rand() < 0.75) {
      paymentStatus = 'paid';
      paymentDate = deliveredAt;
    }

    items.push({
      trackingCode: `ZE-${dayKey}-${String(seq).padStart(3, '0')}`,
      senderName: sender,
      senderDni: `9${digits(7)}`,
      senderPhone: `90000${digits(4)}`,
      senderEmail: `${slug(sender.split(' ')[0])}.${slug(sender.split(' ')[1])}${i}@${DEMO_EMAIL_DOMAIN}`,
      originAddress: `${pick(STREETS)} ${int(100, 2999)}, Lima (demo)`,
      recipientName: recipient,
      recipientPhone: `90000${digits(4)}`,
      destinationCity: city,
      packageSize: size,
      packageWeight: weight,
      packageDescription: pick(ITEMS),
      price,
      status,
      currentLocation,
      etaDate,
      paymentStatus,
      paymentDate,
      deliveredAt,
      createdAt,
      history,
    });
  }
  return items;
}
