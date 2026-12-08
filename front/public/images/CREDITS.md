# Image credits

- `hero-ruta-ext.jpg`: truck and road from the client's mockup (`mejoras.pdf`, page 1), upscaled 4x
  with Real-ESRGAN x4plus (BSD-3, `SceneWorks/real-esrgan-onnx`). Sky, peaks and left side from
  "Snowy Annapurna Range - panorama" by Ali Sabbagh, Wikimedia Commons, CC0 1.0 (public domain
  dedication, no attribution required), colour-matched to the mockup.
- `cargo-paqueteria.jpg`, `cargo-general.jpg`: cropped from the same mockup and upscaled 4x with
  Real-ESRGAN. They are 960px wide; do not display them larger than that.
- `cargo-agricola.jpg`: "Banana farmers, Zimbabwe" by USAID in Africa, Wikimedia Commons, public
  domain, https://commons.wikimedia.org/wiki/File:Banana_farmers,_Zimbabwe_(39695820082).jpg.
  Cropped to 3:2 and resized to 1800x1200.
- `logo-zeus-express.svg`, `logo-zeus-express-light.svg` and, in `front/public`, `favicon.svg`,
  `favicon.ico`, `apple-touch-icon.png`: the Zeus Express logo of the mockup redrawn as vectors.
  The mark is traced from the mockup; "ZEUS / EXPRESS" is set in Montserrat Black Italic
  (SIL Open Font License 1.1, converted to outlines).

- Destination photos, from Wikimedia Commons, all CC BY-SA 4.0 (attribution required, adaptations
  must stay under the same licence). Each is cropped to 4:3 and resized to 800x600. The landing and
  `/nosotros` show the credit line (see `front/src/lib/destinations.ts`).
  - `destinos/pucallpa.jpg`: "Frontis del puerto N° 1 de Pucallpa" by Nicol Yurimico,
    https://commons.wikimedia.org/wiki/File:Frontis_del_puerto_N%C2%B0_1_de_Pucallpa.jpg
  - `destinos/huanuco.jpg`: "Templo de las Manos Cruzadas, Kotosh, Huánuco" by Juan A. Morales C.,
    https://commons.wikimedia.org/wiki/File:Templo_de_las_Manos_Cruzadas,_Kotosh,_Hu%C3%A1nuco.jpg
  - `destinos/ayacucho.jpg`: "Catedral de Huamanga - Ayacucho" by Erick Roberth Guerrero Rivera,
    https://commons.wikimedia.org/wiki/File:Catedral_de_Huamanga_-_Ayacucho.jpg
  - `destinos/tingo-maria.jpg`: "Muntanya la Bella Durmiente entre Tingo María i el Parc Nacional de
    Tingo María" by Pitxiquin,
    https://commons.wikimedia.org/wiki/File:Muntanya_la_Bella_Durmiente_entre_Tingo_Mar%C3%ADa_i_el_Parc_Nacional_de_Tingo_Mar%C3%ADa.jpg

Rebuild them with `scripts/images/build.py`; how and why: `docs/imagenes-real-esrgan.md`.
