# Poetas Renacidxs — Plataforma Cultural

Landing page interactiva para **Poetas Renacidxs**, una organización cultural del Valle de Aburrá (Medellín). Este proyecto cuenta con una visualización horizontal en computadores y una adaptación vertical responsiva para dispositivos móviles.

---

## 🛠️ Arquitectura y Funcionamiento

El proyecto está construido puramente con tecnologías nativas del navegador (Vanilla HTML, CSS y JavaScript) para garantizar la máxima velocidad de carga y simplicidad en el mantenimiento.

### 1. Sistema de Scroll Horizontal (Desktop)
* **Mapeo de Scroll:** Para evitar los problemas de rendimiento típicos de los trackpads de portátiles y los ratones tradicionales, el scroll horizontal se controla mediante el scroll vertical nativo del navegador.
* **Mecánica:** El contenedor principal `.scroll-container` tiene `position: fixed`. JavaScript mide el ancho total del contenedor y asigna esa dimensión como la altura (`height`) del `body`. A medida que el usuario se desplaza verticalmente, el script traduce ese valor a una transformación CSS (`translateX`) en el contenedor.
* **Responsividad (Móvil):** En pantallas menores a `768px`, el scroll horizontal se desactiva por completo en CSS (`position: static`, `flex-direction: column`) y JS. La página pasa a comportarse como una landing page vertical de desplazamiento nativo estándar, asegurando una experiencia óptima y natural en celulares. Además, las tarjetas de la sección Publicaciones se apilan verticalmente adoptando un formato de caja horizontal muy compacto y fácil de leer.

### 2. Carrito de Compras & Checkout
* **Persistencia en Memoria:** Los productos seleccionados se añaden al estado global `AppState.cart`.
* **Sonido Retro (Web Audio API):** Al añadir un producto al carrito, se genera un arpegio sintetizado en tiempo real (notas C5 -> E5 -> G5) usando osciladores nativos del navegador (`OscillatorNode`), sin necesidad de descargar archivos de audio pesados.
* **Integración con WhatsApp:** El checkout recopila los items del carrito, calcula el total y genera un enlace directo a WhatsApp (`wa.me`) con el texto formateado listo para enviar el pedido.

### 3. Registro de Escuela (Formulario)
* **Modal Brutalista:** El formulario de inscripción a los talleres se despliega en un modal con diseño brutalista.
* **Envío de Datos:** Los datos del formulario se envían de forma asíncrona (AJAX / Fetch) a través del servicio de FormSubmit (`https://formsubmit.co/ajax/...`). El usuario recibe respuestas visuales interactivas según el estado de la petición (Enviando, Éxito, Error).

---

## 📁 Estructura del Proyecto

* 📄 `index.html` - Estructura semántica HTML5 organizada en paneles.
* 📄 `style.css` - Estilos con diseño brutalista, variables CSS globales, y sistema de grillas responsivas.
* 📄 `script.js` - Lógica de control de scroll, reproducción de sonido retro, gestión del carrito e inscripciones.
* 📁 Recursos Multimedia:
  * `taller-escuela.jpg` - Fondo para la sección de La Escuela.
  * `escuela-bg.jpg` - Imagen para la tarjeta de libro/publicación.
  * `fanzine.jpg` - Imagen para la tarjeta de fanzine.

---

## 🏷️ Etiquetas de Trabajo en el Código

Para facilitar la colaboración, hemos estructurado el código con secciones bien delimitadas. Al inspeccionar `script.js` y `style.css`, encontrarás:
* **`// =========================================`** para separar las grandes capas del sistema (Scroll, Carrito, Menú Hamburguesa, Formulario).
* **`AppState`** y **`DOM`** al inicio del script como únicas fuentes de verdad de estado y selectores, evitando selectores duplicados o "código espagueti".
