import type { QuoteConfig } from '../components/QuoteForm';

/** Formulario 01 of mejoras.pdf. */
export const AGRICOLA_QUOTE: QuoteConfig = {
  id: 'agricola',
  service: 'carga agrícola',
  fields: [
    { name: 'nombre', label: 'Nombre o razón social', type: 'text', required: true, placeholder: 'Ej. Producciones del Valle SAC', autoComplete: 'organization' },
    { name: 'telefono', label: 'Teléfono / WhatsApp', type: 'tel', required: true, placeholder: 'Ej. 987 654 321', autoComplete: 'tel-national', half: true },
    { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, placeholder: 'Ej. contacto@empresa.com', autoComplete: 'email', half: true },
    { name: 'producto', label: 'Producto agrícola', type: 'select', required: true, placeholder: 'Selecciona un producto', options: ['Plátano', 'Papaya', 'Palta', 'Otros'], otherLabel: '¿Qué producto?', half: true },
    { name: 'presentacion', label: 'Presentación de la carga', type: 'select', options: ['Racimos', 'Jabas', 'Cajas', 'Otra presentación'], half: true },
    { name: 'cantidad', label: 'Cantidad aproximada', type: 'text', required: true, placeholder: 'Ej. 20 toneladas', hint: 'Puedes usar unidades, jabas, cajas o toneladas.' },
    { name: 'origen', label: 'Lugar de recojo (origen)', type: 'text', required: true, placeholder: 'Ej. Satipo, Junín', half: true },
    { name: 'destino', label: 'Destino', type: 'text', required: true, placeholder: 'Ej. Lima, Ate', half: true },
    { name: 'fecha', label: 'Fecha tentativa', type: 'date', half: true },
    { name: 'detalles', label: 'Detalles adicionales', type: 'textarea', placeholder: 'Tipo de empaque, horario, requisitos y otras indicaciones' },
  ],
};

/** Formulario 03 of mejoras.pdf. */
export const GENERAL_QUOTE: QuoteConfig = {
  id: 'general',
  service: 'carga general',
  fields: [
    { name: 'nombre', label: 'Nombre o razón social', type: 'text', required: true, placeholder: 'Ej. Comercial Andina SAC', autoComplete: 'organization' },
    { name: 'telefono', label: 'Teléfono / WhatsApp', type: 'tel', required: true, placeholder: 'Ej. 987 654 321', autoComplete: 'tel-national', half: true },
    { name: 'correo', label: 'Correo electrónico', type: 'email', placeholder: 'Ej. contacto@empresa.com', autoComplete: 'email', half: true },
    {
      name: 'tipo',
      label: 'Tipo de carga',
      type: 'select',
      required: true,
      options: ['Mercadería general', 'Línea blanca', 'Vehículos', 'Equipos y maquinaria', 'Carga de otra agencia', 'Otros'],
      otherLabel: '¿Qué tipo de carga?',
    },
    { name: 'descripcion', label: 'Descripción de la carga', type: 'textarea', required: true, placeholder: 'Ej. 1 refrigeradora, 2 lavadoras, 1 vehículo, pallets o equipos' },
    { name: 'peso', label: 'Peso aproximado (kg o ton)', type: 'text', required: true, placeholder: 'Ej. 3,000 kg / 5 toneladas', half: true },
    { name: 'dimensiones', label: 'Dimensiones o volumen', type: 'text', placeholder: 'Largo, ancho y alto, o volumen', half: true },
    { name: 'modalidad', label: 'Modalidad', type: 'select', options: ['Carga consolidada', 'Unidad completa', 'Alquiler de camión'], half: true },
    { name: 'seguro', label: '¿Requiere seguro?', type: 'select', options: ['Sí', 'No', 'Necesito asesoría'], half: true },
    { name: 'origen', label: 'Lugar de recojo (origen)', type: 'text', required: true, placeholder: 'Ej. Lima', half: true },
    { name: 'destino', label: 'Destino', type: 'text', required: true, placeholder: 'Ej. Arequipa', half: true },
    { name: 'fecha', label: 'Fecha tentativa', type: 'date', half: true },
    { name: 'fotos', label: 'Fotos de la carga', type: 'photos' },
    { name: 'detalles', label: 'Detalles adicionales', type: 'textarea', placeholder: 'Instrucciones, horarios, accesos u otras observaciones' },
  ],
};
