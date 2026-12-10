// WhatsApp number in international format, digits only (e.g. 51987654321).
// Without it, wa.me opens WhatsApp and asks the user to pick the contact.
const NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');

/** False when VITE_WHATSAPP_NUMBER is missing from the build; WhatsApp links then have no recipient. */
export const WHATSAPP_CONFIGURED = NUMBER.length > 0;

export function whatsappUrl(text: string): string {
  return `https://wa.me/${NUMBER}?text=${encodeURIComponent(text)}`;
}
