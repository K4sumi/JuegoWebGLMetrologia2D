# Metrología para niños

Juego educativo de DarkRocky Studios para aprender a medir: litros con vasos de agua, centímetros sumando barras e instrumentos de medición.

Esta versión es un **remaster web**: el mismo juego (pantallas, textos, voces, posiciones y mecánicas) reescrito en HTML, CSS y JavaScript, sin Unity. Carga en un segundo, funciona en celular y no necesita compilar nada.

- Juego: `index.html`, `style.css`, `game.js` y `assets/`
- Versión original en Unity WebGL, intacta: carpeta `original/` (se abre en `/original/`)

## Qué cambió respecto al original

**Arreglos**
- Registro: PlayFab rechazaba nombres con espacios o tildes (exige un usuario de 3 a 20 letras o números) y el juego no avisaba. Ahora se crea un usuario válido a partir del nombre y el nombre completo se guarda como nombre para mostrar.
- Registro: mensajes claros cuando falta un campo, el correo no es válido, la contraseña es corta o no coincide.
- Juego 2: al sacar una barra de un espacio su valor seguía sumando (40 + 20, tirar la de 40, y el total seguía en 60). Ahora cada espacio vale lo que tiene dentro.
- Juego 3: las voces de los instrumentos se encimaban. Ahora suena una sola a la vez.
- La interfaz ya no se corta ni se encima en pantallas que no son de 1920×1080. En celular, el original decía que no era compatible.
- Texto «Welcome to the 1fr game» corregido a «1st».

**Mejoras visuales**
- Fondos de laboratorio redibujados en vector. Los originales eran imágenes de stock con marca de agua.
- Vasos de vidrio vectoriales con marcas cada 5 L, globos de texto y signos nítidos a cualquier tamaño.
- Transición de escena con una manecilla de reloj, animaciones de Miss Minutes y respuesta visual al tocar cada botón.
- Control de volumen (subir, bajar y silenciar, también en iPhone), pantalla completa, aviso para girar el celular, navegación con teclado y respeto por «reducir movimiento».

## Publicado

- Firebase Hosting: https://metrologia-ninos.web.app (sitio `metrologia-ninos` del proyecto `darkrockyrobotics`)
- Para volver a publicar: `firebase deploy --only hosting:metrologia-ninos`

## Probar en local

Basta con un servidor estático cualquiera:

```
python -m http.server 8000
```

y abrir http://localhost:8000/. Con `#demo` al final (solo en localhost) se salta el registro.
