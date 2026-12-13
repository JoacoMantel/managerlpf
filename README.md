# ⚽ Manager LPF

Juego de manager de fútbol de la **Liga Profesional Argentina**, con los 30 clubes, sus estadios y planteles reales de la temporada 2026. Funciona completo en el navegador: no necesita servidor, base de datos ni instalación.

## Qué tiene

- **Liga y calendario**: 30 equipos, todos contra todos (29 fechas), tabla de posiciones, goleadores, asistencias y mejores promedios.
- **Plantel y táctica**: 7 formaciones, mentalidad (defensiva / equilibrada / ofensiva), alineación en una cancha interactiva y alineación automática. Los jugadores rinden menos fuera de su puesto.
- **Partidos**: simulación con goles, asistencias, tarjetas, lesiones, posesión, remates y puntajes por jugador. Tu partido se ve minuto a minuto.
- **Fichajes**: buscador de todos los jugadores de la liga con filtros, ofertas, jugadores libres, lista de venta, ofertas de otros clubes por tus jugadores y mercado activo entre los clubes de la IA.
- **Finanzas**: presupuesto, sueldos, TV y sponsors, recaudación según el estadio y el precio de la entrada, premios a fin de temporada.
- **Temporadas**: al terminar cada temporada los jóvenes mejoran, los veteranos declinan, algunos se retiran y suben juveniles.
- **Guardado** automático en el navegador, más exportar o importar la partida como archivo `.json` para pasarla a otro dispositivo.

## Jugar

Abrí `index.html` en el navegador, o publicalo con GitHub Pages para jugar desde cualquier dispositivo.

### Publicar en GitHub Pages

1. Creá un repositorio nuevo en GitHub (puede ser privado si tu plan incluye Pages para repos privados; si no, público).
2. Subí todo el contenido de esta carpeta a la raíz del repo:
   ```bash
   git init
   git add .
   git commit -m "Manager LPF"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/manager-lpf.git
   git push -u origin main
   ```
3. En el repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, rama `main`, carpeta `/ (root)`.
4. En uno o dos minutos queda en `https://TU-USUARIO.github.io/manager-lpf/`.

> La partida se guarda en el navegador de cada dispositivo. Para seguir la misma partida en otro, usá **Opciones → Exportar partida** y después **Importar** en el otro dispositivo.

## Estructura

```
index.html            página principal
css/style.css         estilos
js/data-clubs.js      clubes: nombre, estadio, ciudad, capacidad, colores, reputación
js/data-players.js    planteles: nombre;posición;edad;nacionalidad;valor (miles de €)
js/game.js            motor: valoraciones, fixture, simulación, mercado, finanzas, guardado
js/ui.js              interfaz y navegación
```

## Editar datos

- **Jugadores**: en `js/data-players.js`, cada club empieza con `#clave` (por ejemplo `#boca`) y sigue una línea por jugador. Para sumar, sacar o mover jugadores, editá esas líneas. La media del jugador se calcula a partir del valor de mercado y la edad.
- **Clubes y estadios**: en `js/data-clubs.js`. Las capacidades de los estadios son aproximadas.
- Los cambios en los datos se aplican al **empezar una partida nueva**; las partidas guardadas conservan sus datos.

## Datos

Planteles tomados de Transfermarkt (diciembre de 2026). Los nombres reales de clubes y jugadores son para uso personal o entre amigos; si algún día lo publicás de forma comercial, hacen falta licencias.
