import { Link } from 'react-router-dom';
import { whatsappUrl, WHATSAPP_CONFIGURED } from '../lib/whatsapp';
import { CONTACT } from '../lib/contact';
import './Legal.css';

type Kind = 'privacidad' | 'terminos' | 'reclamos';

const MAIL = CONTACT.email;
const CLAIM_BODY = [
  'Nombre completo:',
  'DNI o carné de extranjería:',
  'Celular o correo:',
  'Código de rastreo (si lo tienes):',
  '',
  'Tipo: reclamo / queja (borra lo que no corresponda)',
  'Qué ocurrió:',
  'Qué solución esperas:',
].join('\n');
const CLAIM_MAILTO = `mailto:${MAIL}?subject=${encodeURIComponent('Reclamo o queja - Zeus Express')}&body=${encodeURIComponent(CLAIM_BODY)}`;

const PAGES: Record<Kind, { title: string; lead: string; sections: { id: string; title: string; body: React.ReactNode }[] }> = {
  privacidad: {
    title: 'Política de privacidad',
    lead: 'Qué datos pedimos, para qué los usamos y cómo puedes ejercer tus derechos.',
    sections: [
      {
        id: 'responsable',
        title: 'Quién es el responsable',
        body: (
          <p>
            Zeus Express, con operación en Lima, Perú. Puedes escribirnos a{' '}
            <a href={`mailto:${MAIL}`}>{MAIL}</a> o llamar al <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>.
          </p>
        ),
      },
      {
        id: 'datos',
        title: 'Qué datos recogemos',
        body: (
          <ul>
            <li>
              <strong>Al registrar un envío:</strong> nombre, DNI, celular, correo (si lo indicas) y dirección de quien
              envía; nombre, celular y destino de quien recibe; tamaño, peso y descripción del paquete.
            </li>
            <li>
              <strong>Al pedir una cotización:</strong> nombre o razón social, teléfono, correo y los detalles de la
              carga que escribas. La solicitud se envía por WhatsApp. Las fotos o los audios los compartes tú, en ese
              mismo chat.
            </li>
            <li>
              <strong>Al rastrear un envío:</strong> solo el código de rastreo.
            </li>
          </ul>
        ),
      },
      {
        id: 'uso',
        title: 'Para qué los usamos',
        body: (
          <p>
            Para registrar y transportar tu envío, informarte su estado, responder tus cotizaciones, contactarte si hay
            algún problema con la entrega y atender tus reclamos. No los usamos para otra finalidad.
          </p>
        ),
      },
      {
        id: 'almacenamiento',
        title: 'Dónde se guardan',
        body: (
          <p>
            Los envíos se guardan en una base de datos alojada en Cloudflare. Solo el personal autorizado de Zeus Express
            puede verlos, desde un panel con usuario y contraseña. Conservamos los datos mientras sean necesarios para
            prestar el servicio y atender reclamos.
          </p>
        ),
      },
      {
        id: 'derechos',
        title: 'Tus derechos',
        body: (
          <p>
            Según la Ley N.° 29733, de Protección de Datos Personales, puedes pedir acceso, rectificación, cancelación u
            oposición sobre tus datos. Escríbenos a <a href={`mailto:${MAIL}`}>{MAIL}</a> con tu nombre y tu DNI, y
            cuéntanos qué necesitas.
          </p>
        ),
      },
      {
        id: 'navegador',
        title: 'Cookies y datos en tu navegador',
        body: (
          <p>
            Este sitio no usa cookies de publicidad ni de seguimiento. Mientras llenas un formulario, tu navegador guarda
            un borrador en la sesión para que no pierdas lo escrito; se borra al enviar el formulario o al cerrar la
            pestaña. Solo el panel de administración usa una cookie de sesión, para el personal.
          </p>
        ),
      },
    ],
  },

  terminos: {
    title: 'Términos del servicio',
    lead: 'Cómo funciona el servicio de paquetería y carga de Zeus Express.',
    sections: [
      {
        id: 'servicio',
        title: 'El servicio',
        body: (
          <p>
            Zeus Express presta servicio de transporte interprovincial de paquetería y encomiendas, carga general y
            carga agrícola desde Lima. La paquetería se registra en la web. La carga general y la agrícola se cotizan
            según cada caso.
          </p>
        ),
      },
      {
        id: 'tarifas',
        title: 'Tarifas y pago',
        body: (
          <>
            <p>
              La tarifa de paquetería depende del destino y del tamaño del paquete. Puedes verla en{' '}
              <Link to="/tarifas">Tarifas</Link> y al registrar el envío. El pago es contra entrega, en destino, en
              soles (S/).
            </p>
            <p>
              Las cotizaciones de carga general y agrícola se responden por WhatsApp, según el volumen, el peso y el
              destino.
            </p>
          </>
        ),
      },
      {
        id: 'tamanos',
        title: 'Tamaños y peso',
        body: (
          <p>
            Los límites por tamaño son: XXS hasta 0,25 kg, XS hasta 0,5 kg, S hasta 2 kg, M hasta 5 kg y L hasta 10 kg.
            Los sobres no tienen límite de peso. Elige el tamaño que corresponde a tu paquete.
          </p>
        ),
      },
      {
        id: 'rastreo',
        title: 'Seguimiento',
        body: (
          <p>
            Al registrar un envío recibes un código de rastreo con el formato ZE-AAAAMMDD-###. Con él puedes ver el
            estado en <Link to="/rastrear">Rastrea tu envío</Link>.
          </p>
        ),
      },
      {
        id: 'datos-veraces',
        title: 'Información que declaras',
        body: (
          <p>
            Quien registra un envío declara que los datos del remitente, del destinatario y del contenido son
            verdaderos y que puede enviar lo que declara.
          </p>
        ),
      },
      {
        id: 'mas',
        title: 'Más información',
        body: (
          <p>
            Cómo tratamos tus datos está en la <Link to="/privacidad">política de privacidad</Link>. Si algo no salió
            bien, mira <Link to="/reclamos">reclamos y quejas</Link>.
          </p>
        ),
      },
    ],
  },

  reclamos: {
    title: 'Reclamos y quejas',
    lead: 'Si algo no salió bien, cuéntanoslo. Te respondemos por el mismo medio por el que nos escribas.',
    sections: [
      {
        id: 'diferencia',
        title: 'Reclamo o queja',
        body: (
          <ul>
            <li>
              <strong>Reclamo:</strong> no estás conforme con el servicio que contrataste, por ejemplo un envío que
              llegó dañado, tarde o no llegó.
            </li>
            <li>
              <strong>Queja:</strong> te incomodó la atención que recibiste, sin que se haya afectado el servicio.
            </li>
          </ul>
        ),
      },
      {
        id: 'como',
        title: 'Cómo presentarlo',
        body: (
          <>
            <p>Escríbenos y cuéntanos lo ocurrido. Para atenderte mejor, incluye:</p>
            <ul>
              <li>Tu nombre completo y tu DNI o carné de extranjería.</li>
              <li>Un celular o un correo para responderte.</li>
              <li>El código de rastreo del envío, si lo tienes.</li>
              <li>Qué ocurrió y qué solución esperas.</li>
            </ul>
            <div className="legal-actions">
              <a className="btn btn-primary" href={CLAIM_MAILTO}>
                Escribir por correo
              </a>
              {WHATSAPP_CONFIGURED && (
                <a
                  className="btn btn-outline"
                  href={whatsappUrl('Hola Zeus Express, quiero presentar un reclamo o una queja.')}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Escribir por WhatsApp
                </a>
              )}
              <a className="btn btn-outline" href={CONTACT.phoneHref}>
                Llamar al {CONTACT.phone}
              </a>
            </div>
          </>
        ),
      },
      {
        id: 'plazo',
        title: 'Plazo de respuesta',
        body: <p>Respondemos en un máximo de 30 días calendario, que es el plazo que fija la ley.</p>,
      },
      {
        id: 'indecopi',
        title: 'Si no quedas conforme',
        body: (
          <p>
            Puedes acudir al{' '}
            <a href="https://www.indecopi.gob.pe" target="_blank" rel="noopener noreferrer">
              Indecopi
            </a>
            , la autoridad de protección al consumidor, después de haber presentado tu reclamo a Zeus Express.
          </p>
        ),
      },
    ],
  },
};

export default function Legal({ kind }: { kind: Kind }) {
  const page = PAGES[kind];
  return (
    <main className="legal-page">
      <section className="page-hero" style={{ '--hero-image': "url('/images/port.jpg')" } as React.CSSProperties}>
        <div className="container">
          <h1>{page.title}</h1>
          <p>{page.lead}</p>
        </div>
      </section>

      <div className="container legal-body">
        <article className="card legal-card">
          {page.sections.map((s) => (
            <section key={s.id} aria-labelledby={`legal-${s.id}`} className="legal-section">
              <h2 id={`legal-${s.id}`}>{s.title}</h2>
              {s.body}
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
