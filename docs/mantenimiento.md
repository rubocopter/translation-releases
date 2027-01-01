# Mantenimiento de las publicaciones

El catálogo es la fuente de las versiones vigentes; las fichas del sitio pueden enlazar
cada historial de manera estable mediante `changelogs/<slug>.md`. Este repositorio
conserva `schemaVersion: 1` y los campos existentes, incluidos los enlaces de
publicaciones históricas que siguen siendo públicos.

## Cuando haya una nueva versión

1. Comprueba el paquete, sus requisitos y limitaciones, su huella SHA-256 y su tamaño.
   Conserva las etiquetas, publicaciones y activos anteriores. Si la publicación es
   preliminar, conserva esa condición en GitHub y en el catálogo.
2. Actualiza la versión vigente de ese proyecto en `catalog.json`: `version`, `tag`,
   `releaseUrl`, `downloadUrl`, `asset`, `sha256`, `size`, `source` y `beta`.
   Las publicaciones centrales llevan el prefijo del juego (o `tagPrefix` cuando
   se define explícitamente). No cambies `slug` o `siteSlug` innecesariamente.
3. Añade al comienzo del historial de ese proyecto los cambios, la fecha y el
   enlace a la publicación. Los historiales enlazan páginas de release, no los ZIP
   de versiones anteriores. Si una publicación histórica ya no es públicamente
   accesible, conserva su versión y sus cambios documentados sin ofrecer un enlace
   roto; no se debe recrear una publicación retirada.
4. Regenera y valida:

   ```sh
   node generate-readme.mjs
   node validate.mjs
   node --test
   node verify-public.mjs --site
   ```

   Los tres primeros pasos se ejecutan sin red ni credenciales. El cuarto consulta
   en solo lectura metadatos de GitHub mediante GitHub CLI y comprueba las fichas web;
   no descarga los archivos del juego. Comprueba la visibilidad pública de cada
   repositorio antes de consultar releases. La CI conserva la validación offline.
5. Sincroniza las fichas del sitio y comprueba sus enlaces a este repositorio.

Si incorporas un nuevo juego, crea su historial, conserva slugs únicos y actualiza
los desplegables de los tres formularios y la etiqueta correspondiente. La agrupación
por saga se define en `catalog-tools.mjs`; los demás juegos aparecen en Otros proyectos.

## Historial y fuentes documentadas

El 01/01/2027 se comprobaron las 11 versiones vigentes y la versión histórica todavía
catalogada de I AM YOUR BEAST VR, en cuatro repositorios públicamente accesibles.
Los activos coincidían con su nombre, URL, tamaño y SHA-256 registrados; las versiones
preliminares coincidían con el indicador de prerelease de GitHub. Las 15 fichas web
respondieron correctamente. La versión anterior de Kenzan rc.3 y la beta retirada
de Apollo constan en el historial público de `catalog.json`. La documentación del
paquete público de NOAH v1.2.2 identifica v1.0.0, v1.1.0, v1.2.0 y v1.2.1; no se
atribuyen cambios individuales no documentados.

Los historiales resumen las notas de las páginas de publicación y, cuando procede,
los documentos de los paquetes vigentes cuya huella coincide con la publicada:
`README.md` y `manifest.json` de NOAH; `CHANGELOG.md` de Phoenix Wright; `RELEASE_NOTES.md`
de Kenzan, y las instrucciones públicas de CHAOS;CHILD y ROBOTICS;NOTES ELITE.
Las tres distribuciones anteriores conservan sus enlaces públicos y se han añadido
las huellas y tamaños comprobados a sus entradas vigentes. No se incluyen enlaces
a repositorios privados, ni se afirma que exista una descarga actual de los
proyectos en revisión.

## Formularios de incidencias

`node validate.mjs` comprueba que los tres formularios tienen un desplegable de
proyecto obligatorio y que sus opciones coinciden exactamente con los 15 slugs
actuales del catálogo, sin repetidos ni faltantes; también comprueba sus campos de
versión, escena, reproducción y captura. No se ha enviado ninguna incidencia de
prueba ni se ha comprobado el comportamiento del desplegable con una sesión
autenticada. Si un enlace de ficha incluye parámetros de proyecto/versión, el
usuario debe comprobar los campos y seleccionar manualmente el juego cuando haga
falta; no se da por garantizado el rellenado de opciones por URL.
