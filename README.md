# Intervalo

Prototipo web de entrenamiento para iPhone con las 24 pantallas del diseño de Intervalo. La navegación reúne Hoy, Clases, Actividad y Perfil.

Las clases tienen guías por bloques con instrucciones, temporizador y video en los movimientos con demostración. Desde Actividad se puede registrar tiempo y, con permiso de ubicación, distancia y ritmo en carrera o caminata. El historial, los planes y las preferencias se guardan en este navegador. Los valores de ejemplo se identifican en pantalla.

## Ejecutar

Abre `index.html` en un navegador moderno o sirve la carpeta por HTTP con `python3 -m http.server 8000`. En iPhone, abre la dirección del servidor en Safari. El checkout incluye las demostraciones propias, la fotografía de campaña y las láminas de miniaturas. El reproductor usa MP4 H.264 en línea y respeta la preferencia de movimiento reducido para el inicio automático.

Cada video CC0 puede reproducirse desde su URL fijada cuando falta la copia local. Para preparar una copia sin conexión, ejecuta `python3 scripts/preparar_media.py --fotogramas` con FFmpeg. El comando descarga los medios CC0 con verificación de integridad y genera pósteres, GIF y fotogramas para los videos CC0 y los MP4 propios ya incluidos. Los GIF originales y los fotogramas de producción de los clips propios se guardan por separado del código.

## Catálogos

- **Lanzamiento** abre con 120 ejercicios reproducibles. Incluye las fichas originales que ya tienen video y completa la selección con otros movimientos que conservan su nombre y equipo.

- **Catálogo original** conserva las 120 fichas numeradas. Solo las variantes con una demostración equivalente o propia revisada habilitan el reproductor y el botón de añadir a una sesión.
- **Biblioteca de video** contiene 143 movimientos fotorrealistas con sus nombres y equipo, de forma independiente del catálogo original.
- Las portadas de las 24 pantallas están en `assets/fotos/editorial/`. Las fuentes y sus licencias están en `assets/tipografia/`.
- Los videos, pósteres, GIF y secuencias WebP se separan dentro de `assets/demostraciones/`. El paquete **Gymapp_Intervalo_Fotogramas_01.zip** y **Gymapp_Intervalo_Fotogramas_02.zip** contienen las secuencias numeradas de los videos y de las demostraciones propias.

Si cambias los pósteres, recompón las láminas con `python3 scripts/preparar_miniaturas.py` (Pillow). Después de editar metadatos, regenera `data/catalogo.js` con `python3 scripts/compilar_catalogo.py`. El catálogo de medios y sus fuentes están documentados en [Procedencia](docs/PROCEDENCIA.md).
