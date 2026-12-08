// WhatsApp number in international format, digits only (e.g. 51987654321).
// Without it, wa.me opens WhatsApp and asks the user to pick the contact.
const NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');

export function whatsappUrl(text: string): string {
  return `https://wa.me/${NUMBER}?text=${encodeURIComponent(text)}`;
}
