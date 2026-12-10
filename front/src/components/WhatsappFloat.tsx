import { useEffect, useState } from 'react';
import WhatsappIcon from './WhatsappIcon';
import { whatsappUrl, WHATSAPP_CONFIGURED } from '../lib/whatsapp';
import './WhatsappFloat.css';

/**
 * Round WhatsApp button fixed to the corner, for phones and tablets (on desktop the header already has
 * "Cotiza ahora"). It only shows when a number is configured, and it hides while the footer is on screen
 * so it never covers the footer links.
 */
export default function WhatsappFloat() {
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const footer = document.querySelector('.site-footer');
    if (!footer || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  if (!WHATSAPP_CONFIGURED) return null;

  return (
    <a
      href={whatsappUrl('Hola Zeus Express, tengo una consulta.')}
      className={`wa-float ${footerVisible ? 'is-hidden' : ''}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      tabIndex={footerVisible ? -1 : 0}
    >
      <WhatsappIcon />
    </a>
  );
}
