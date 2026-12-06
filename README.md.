# VoiceKeeper

Bot normal de Discord (no es un self-bot) que ofrece `/join canal_id` y `/leave`.

## Requisitos
- Node.js 20 o superior.
- Una aplicación/bot creado en Discord Developer Portal.
- Variables de entorno privadas: `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`.

## Configuración
1. Instala dependencias con `npm install`.
2. Configura las tres variables de entorno en el panel **Secrets / Variables** del alojamiento. No pongas el token en el código ni lo compartas.
3. En Discord Developer Portal, para la instalación del servidor, usa los ámbitos `bot` y `applications.commands`; permisos mínimos: `View Channels` y `Connect`.
4. Inicia con `npm start`.
5. En el servidor, ejecuta `/join` e introduce el ID del canal de voz. Usa `/leave` para salir.

`CLIENT_ID` es el ID de aplicación. `GUILD_ID` es el ID del servidor.

## Importante
- El bot solo puede entrar si tiene acceso al canal y permiso para conectarse.
- Ningún bot puede impedir que un administrador/moderador lo desconecte, lo expulse o le quite permisos.
- Permanecer 24/7 requiere un alojamiento que mantenga el proceso activo. El plan gratuito de un proveedor puede suspender procesos o tener límites; comprueba los precios antes de activar cualquier servicio.
- Este bot no reproduce audio y no usa una cuenta de usuario (self-bot).
