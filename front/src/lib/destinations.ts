/** Destinations shown with a photo on the landing. The full list lives on /tarifas. */
export type FeaturedDestination = {
  /** Must match the destination name returned by /api/pricing. */
  city: string;
  image: string;
  alt: string;
  credit: { work: string; author: string; url: string };
};

export const PHOTO_LICENSE = {
  name: 'CC BY-SA 4.0',
  url: 'https://creativecommons.org/licenses/by-sa/4.0/',
};

// Photos from Wikimedia Commons; the credits are also in public/images/CREDITS.md.
export const FEATURED_DESTINATIONS: FeaturedDestination[] = [
  {
    city: 'Pucallpa',
    image: '/images/destinos/pucallpa.jpg',
    alt: 'Embarcaciones en el puerto de Pucallpa, a orillas del río Ucayali',
    credit: {
      work: 'Frontis del puerto N° 1 de Pucallpa',
      author: 'Nicol Yurimico',
      url: 'https://commons.wikimedia.org/wiki/File:Frontis_del_puerto_N%C2%B0_1_de_Pucallpa.jpg',
    },
  },
  {
    city: 'Huánuco',
    image: '/images/destinos/huanuco.jpg',
    alt: 'Ruinas de piedra de Kotosh con un techo de paja, en Huánuco',
    credit: {
      work: 'Templo de las Manos Cruzadas, Kotosh, Huánuco',
      author: 'Juan A. Morales C.',
      url: 'https://commons.wikimedia.org/wiki/File:Templo_de_las_Manos_Cruzadas,_Kotosh,_Hu%C3%A1nuco.jpg',
    },
  },
  {
    city: 'Tingo María',
    image: '/images/destinos/tingo-maria.jpg',
    alt: 'Carretera con la selva y las montañas de Tingo María al fondo',
    credit: {
      work: 'Muntanya la Bella Durmiente entre Tingo María i el Parc Nacional de Tingo María',
      author: 'Pitxiquin',
      url: 'https://commons.wikimedia.org/wiki/File:Muntanya_la_Bella_Durmiente_entre_Tingo_Mar%C3%ADa_i_el_Parc_Nacional_de_Tingo_Mar%C3%ADa.jpg',
    },
  },
  {
    city: 'Ayacucho',
    image: '/images/destinos/ayacucho.jpg',
    alt: 'Fachada de la catedral de Huamanga, en Ayacucho',
    credit: {
      work: 'Catedral de Huamanga - Ayacucho',
      author: 'Erick Roberth Guerrero Rivera',
      url: 'https://commons.wikimedia.org/wiki/File:Catedral_de_Huamanga_-_Ayacucho.jpg',
    },
  },
];
