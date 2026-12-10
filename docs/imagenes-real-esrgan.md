# Imágenes de la landing con Real-ESRGAN

Cómo se generaron las imágenes del hero y de las tarjetas de servicio a partir del mockup del
cliente (`mejoras.pdf`, página 1), y cómo volver a generarlas.

## Por qué un modelo de super-resolución

El mockup del PDF trae una sola imagen de 1024×1536 px con todo el diseño incrustado. Al recortar
cada foto quedan piezas muy pequeñas: la franja del camión mide 1024×146 px y cada tarjeta unos
300×170 px. En una pantalla de 1920 px, o en un móvil 2x, hay que ampliarlas entre 2 y 4 veces.

Un reescalado clásico (bicúbico o Lanczos) solo interpola píxeles, así que la imagen sale blanda y
con bordes difusos. Un modelo de super-resolución reconstruye detalle plausible: la parrilla del
camión, los espejos, el borde de la cabina y las letras de la caja salen nítidos.

## Modelo

| Dato | Valor |
|------|-------|
| Modelo | Real-ESRGAN x4plus (RRDBNet, 23 bloques) |
| Archivo | `real_esrgan_x4.onnx` de [SceneWorks/real-esrgan-onnx](https://huggingface.co/SceneWorks/real-esrgan-onnx) |
| Origen de los pesos | `RealESRGAN_x4plus.pth` de [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN), exportado a ONNX sin cambios |
| Licencia | BSD-3-Clause |
| SHA-256 | `5c586662929cbc686c1a5c38d9c060dbdb4ea5863a1f7672b8c0761e6b89c033` |
| Entrada | `input`, `[1, 3, h, w]`, float32, RGB en `[0, 1]`, alto y ancho dinámicos |
| Salida | `output`, `[1, 3, 4h, 4w]` |
| Tamaño | unos 67 MB |

Se ejecuta con `onnxruntime` en CPU, sin PyTorch ni GPU. El script verifica el SHA-256 antes de
usar el archivo y se detiene si no coincide.

## Cómo se aplica

### Inferencia por bloques

El modelo procesa la imagen en bloques de 192 px con 12 px de margen. El margen evita costuras
entre bloques: se procesa el bloque con su borde y luego se descarta la parte ampliada del borde.
Así el consumo de memoria no depende del tamaño de la imagen.

### Mezcla con un reescalado normal

Real-ESRGAN está entrenado para limpiar fotos degradadas, y en piel, tela y follaje deja un
aspecto de pintura al óleo. Para compensarlo, el resultado final mezcla dos versiones:

| Imagen | Real-ESRGAN | Bicúbico |
|--------|-------------|----------|
| Tarjetas de servicio | 75% | 25% |
| Franja del camión | 80% | 20% |

Los bordes conservan la nitidez del modelo y las superficies recuperan algo de textura natural.
Después se reduce al tamaño web con `INTER_AREA`, lo que también suaviza artefactos.

### Tarjetas de servicio

`cargo-agricola.jpg`, `cargo-paqueteria.jpg` y `cargo-general.jpg`:

1. Recorte de cada foto del mockup, dejando fuera las esquinas redondeadas y la barra del título.
2. Real-ESRGAN ×4 mezclado con bicúbico, en la proporción de la tabla anterior.
3. Exportación a 960 px de ancho, JPEG progresivo con calidad 84. Esa resolución cubre una tarjeta
   de unos 380 px en pantallas 2x.

### Hero (`hero-ruta-ext.jpg`)

El hero necesita más que ampliar la imagen, porque el recorte del mockup tiene tres problemas:

- El título "Movemos tu carga…" viene incrustado en la imagen, a la izquierda.
- El header del mockup tapa la punta de las montañas, que salen cortadas en línea recta.
- La franja es demasiado ancha y baja para el hero de la web.

El proceso:

1. **Quitar el texto incrustado.** Una máscara detecta las letras blancas (más claras que su
   entorno) y las naranjas (por tono y saturación). OpenCV rellena esa zona con inpainting Telea.
2. **Ampliar la franja del camión** con Real-ESRGAN ×4. Es el paso lento y su resultado queda en
   caché (`band-x4.png`).
3. **Fondo real.** El cielo, los picos y el lado izquierdo salen de una foto CC0 de montañas
   nevadas (ver [Licencias](#licencias)). El script:
   - Detecta la línea de cumbres con bordes Sobel, filtrada con una mediana deslizante para
     descartar el borde de las nubes.
   - Ajusta el color de las montañas a las del mockup, igualando media y desviación en espacio LAB.
   - Aplica al cielo el degradado azul del mockup, conservando la luminancia de las nubes de la foto.
   - Agrega el brillo del sol en la misma posición que en el mockup.
4. **Unir las dos imágenes con máscaras suaves:**
   - A la izquierda se ve solo el fondo y la franja del PDF aparece de forma gradual desde x ≈ 560.
   - Las filas superiores de la franja, donde están los picos cortados, se funden con las montañas
     reales.
   - El camión queda opaco. Su silueta se detecta recorriendo cada columna hacia arriba desde la
     carrocería mientras el píxel siga siendo blanco, así el cielo pálido del mockup sobre el techo
     no se cuela.
5. **Exportación** a 2560×565 px, JPEG progresivo con calidad 82. Esta imagen es solo intermedia y
   queda en `.cache/hero-ruta.jpg`.
6. **Extensión hacia abajo** (`extend_with_haze`). La web pone las tarjetas de servicio sobre la
   parte baja del hero, así que la imagen sigue por debajo de la carretera y termina en el color de
   la página (`#f7f6f4`). No se refleja ni se estira la carretera, porque se nota artificial:
   - Las últimas filas de la foto se desenfocan poco a poco (menos bajo el camión, para que las
     ruedas sigan nítidas).
   - El suelo nace de la última fila de la foto y se suaviza cada vez más hacia abajo.
   - Una sombra de contacto sale desde las ruedas del camión.
   - Una niebla con vetas horizontales sube desde la base de las montañas y se hace opaca al final.
     Sobre el camión es mucho más ligera.
   Sale a 2560×1282 px, JPEG progresivo con calidad 82, en `scripts/images/.cache/hero-ruta-ext.jpg`.

   **El hero que usa hoy el sitio es otra imagen**, entregada por el dueño del proyecto (2560×1280,
   camión en una carretera de montaña). El script ya no escribe en `front/public/images/` para no
   sobrescribirla. Si quieres volver a la versión generada, copia ese archivo sobre
   `front/public/images/hero-ruta-ext.jpg`. El CSS (`Landing.css`) está pensado para la imagen
   del dueño: usa la base del camión (`--hero-truck-base`, 67,5% de la altura) como ancla.
   Los parámetros están como constantes encima de `extend_with_haze`, y sus tamaños son fracciones
   del ancho de la imagen.

En CSS (`Landing.css`), el hero usa la imagen al 100% del ancho, sin recortarla ni estirarla, y la
foto de la carretera ocupa su parte superior (`--hero-photo-h` = ancho / 4.531). En móvil la imagen
se fija en 760 px de alto y se encuadra al 78% para mostrar la cabina.

### Logo y favicon

En el mockup el logo ocupa unos 70 píxeles, demasiado poco para ampliarlo sin que se vea borroso.
Por eso se redibujó como vector:

- **Símbolo:** la barra azul, las dos líneas de velocidad y la diagonal naranja. Se vectorizó una
  sola vez: el recorte se amplió con Real-ESRGAN, se separó por color y cada zona se simplificó a
  un polígono. Los puntos quedaron fijos en `logo.py`, así que generar el logo no necesita el PDF.
- **Texto:** "ZEUS" y "EXPRESS" van en Montserrat Black Italic, la misma familia del sitio,
  convertida a contornos para que el SVG se vea igual sin la fuente instalada. Cada palabra se
  ajusta a la caja que ocupa en el mockup, con letras juntas y un leve estiramiento horizontal.
- **Colores:** medidos en el mockup, azul `#0E2C4E` y naranja `#E2520E`.
- **Versiones:** `logo-zeus-express.svg` para fondos claros (header) y
  `logo-zeus-express-light.svg`, con "ZEUS" en blanco, para fondos oscuros (footer).
- **Favicon:** el símbolo sobre un cuadrado blanco redondeado, para que se lea en pestañas claras
  y oscuras. Sale en SVG, en `.ico` (16, 32 y 48 px) y en PNG de 180 px para iOS.

## Cómo regenerarlas

El código está en `scripts/images/`:

| Módulo | Qué contiene |
|--------|--------------|
| `build.py` | Punto de entrada: elige qué generar (`all`, `cards`, `hero`, `logo`) y de qué PDF |
| `mockup.py` | Extracción de la imagen del PDF, coordenadas de cada recorte y borrado del título incrustado |
| `sr.py` | Real-ESRGAN: descarga y verificación del modelo, inferencia por bloques y mezcla con bicúbico |
| `cards.py` | Las tres fotos de las tarjetas |
| `hero.py` | El hero: fondo, máscaras y composición, cada paso en su función |
| `logo.py` | Logo en SVG (claro y oscuro), `favicon.svg`, `favicon.ico` y `apple-touch-icon.png` |
| `common.py` | Rutas del proyecto y utilidades de lectura, escritura y color |

Los parámetros que se ajustan a mano (recortes, anchos, calidad JPEG, proporción de bicúbico,
colores del cielo, posición del sol) son constantes al inicio de cada módulo.

Requisitos, en un entorno `.venv` en la raíz:

```cmd
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r scripts\images\requirements.txt
```

Uso, con `cwd` en la raíz del proyecto:

```cmd
rem Todo: tarjetas y hero
.venv\Scripts\python.exe scripts\images\build.py

rem Solo una parte
.venv\Scripts\python.exe scripts\images\build.py cards
.venv\Scripts\python.exe scripts\images\build.py hero
.venv\Scripts\python.exe scripts\images\build.py logo

rem Otro PDF (por defecto usa mejoras.pdf en la raíz, que no está versionado)
.venv\Scripts\python.exe scripts\images\build.py --pdf ruta\al\mockup.pdf
```

El script escribe directamente en `front/public/images/`. Todo lo intermedio va a
`scripts/images/.cache/`, que git ignora:

- El modelo (unos 67 MB) y la foto de fondo, que se descargan la primera vez.
- La imagen extraída del PDF, una por cada PDF distinto.
- La franja del camión ya ampliada. Su nombre incluye un hash del recorte, de la proporción de
  bicúbico y del modelo, así que se vuelve a calcular sola cuando alguno cambia.
- Una vista previa del hero (`hero-preview.jpg`) y la máscara del cielo (`hero-sky-mask.png`), para
  revisarlas sin abrir la web.

Tiempos en CPU: las tarjetas tardan uno o dos minutos y el hero unos 4 minutos la primera vez. Si
la franja ya está en caché, el hero se genera en segundos.

## Límites

- **Detalle inventado.** El modelo reconstruye detalle plausible, no real. En los recortes más
  pequeños aparecen textos ilegibles, como el logo de las gorras, y algo de textura pintada.
- **Resolución del origen.** En 1920 px el hero se ve nítido, pero en pantallas 4K se notará algo
  blando. Si el cliente entrega el arte original en alta resolución, conviene reemplazar las
  imágenes por esos archivos.
- **Velocidad.** En CPU, la franja del hero (1024×146 px) tarda unos 4 minutos. Con GPU,
  `onnxruntime-directml` en Windows bajaría a segundos, cambiando el provider en `sr.py`.
- **Recortes fijos.** Las coordenadas de `mockup.py` corresponden a este mockup de 1024×1536 px.
  Si el cliente cambia el diseño, hay que medirlas de nuevo; el script se detiene si la imagen del
  PDF tiene otro tamaño.

## Licencias

- **Real-ESRGAN x4plus:** BSD-3-Clause.
- **Foto de fondo del hero:** "Snowy Annapurna Range - panorama" de Ali Sabbagh,
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Snowy_Annapurna_Range_-_panorama.jpg),
  CC0 1.0. Es una dedicación al dominio público y no exige atribución.
- **Camión, carretera, fotos de las tarjetas y símbolo del logo:** mockup del cliente (`mejoras.pdf`).
- **Tipografía del logo:** Montserrat Black Italic, SIL Open Font License 1.1. Va convertida a
  contornos dentro del SVG, lo que la licencia permite.

El resumen de créditos por archivo está en `front/public/images/CREDITS.md`.
