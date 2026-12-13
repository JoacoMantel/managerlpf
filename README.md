# ⚽ Manager LPF

Juego de manager de fútbol argentino con los 66 clubes de la **Liga Profesional** y la **Primera Nacional**, sus estadios, escudos y planteles reales de la temporada 2026. Funciona completo en el navegador: no necesita servidor, base de datos ni instalación.

## Qué tiene

- **Dos divisiones**: Liga Profesional (30 equipos) y Primera Nacional (36), con 2 ascensos y 2 descensos por temporada. Podés arrancar en cualquiera de las dos.
- **Copa Argentina**: 64 equipos, eliminación directa, penales y premios por ronda.
- **Sponsors**: elegí entre ofertas de sponsor de camiseta (fijo alto, premios por victoria o premio por objetivo) y vendé el nombre del estadio.
- **Estadio**: cada estadio arranca con lo que tiene en la realidad, dividido en cuatro tribunas. Podés ampliar y techar cada tribuna, y mejorar palcos VIP, campo de juego, iluminación, accesos, tienda y museo. Muchas mejoras requieren tener otras construidas antes. Cada mejora cambia la recaudación, los ingresos de TV, las lesiones o la localía, y el dibujo del estadio se actualiza a medida que construís.
- **Cuerpo técnico**: ayudante de campo, preparador físico, médico y jefe de scouting, con niveles del 1 al 5.
- **Inferiores**: invertí en la cantera; cada temporada llega una camada de juveniles y elegís a quién subir.
- **Tablas e historial**: posiciones, goleadores, asistencias, mejores promedios y campeones de cada temporada.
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

Todos los archivos van sueltos en la raíz del repo:

```
index.html        página principal
style.css         estilos
data-clubs.js     clubes: división, nombre, estadio, ciudad, capacidad, colores, reputación, código de Transfermarkt
data-players.js   planteles: nombre;posición;edad;nacionalidad;valor (miles de €)
game.js           motor: divisiones, copa, simulación, mercado, finanzas, sponsors, cuerpo técnico, inferiores, guardado
ui.js             interfaz y navegación
```

## Editar datos

- **Jugadores**: en `data-players.js`, cada club empieza con `#clave` (por ejemplo `#boca`) y sigue una línea por jugador. Para sumar, sacar o mover jugadores, editá esas líneas. La media del jugador se calcula a partir del valor de mercado y la edad.
- **Clubes y estadios**: en `data-clubs.js`. Las capacidades de los estadios son aproximadas.
- Los cambios en los datos se aplican al **empezar una partida nueva**; las partidas guardadas conservan sus datos.

## Datos

Planteles y escudos de Transfermarkt (diciembre de 2026). Las marcas de los sponsors son inventadas. Los nombres reales de clubes y jugadores son para uso personal o entre amigos; si algún día lo publicás de forma comercial, hacen falta licencias.
