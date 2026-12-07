
require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  MessageFlags
} = require('discord.js');

const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState
} = require('@discordjs/voice');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Faltan DISCORD_TOKEN, CLIENT_ID o GUILD_ID.');
  process.exit(1);
}

// Registrar comandos
const commands = [
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('Conecta VoiceKeeper a un canal de voz.')
    .addStringOption(option =>
      option
        .setName('canal_id')
        .setDescription('ID del canal de voz')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Desconecta VoiceKeeper del canal de voz.')
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );

  console.log('Comandos registrados correctamente.');
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.once('ready', () => {
  console.log(`VoiceKeeper conectado como ${client.user.tag}`);
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.inGuild()) return;

  // Responder inmediatamente a Discord
  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  if (interaction.commandName === 'join') {
    try {
      const channelId = interaction.options
        .getString('canal_id', true)
        .trim();

      const channel = await interaction.guild.channels
        .fetch(channelId)
        .catch(() => null);

      if (
        !channel ||
        !channel.isVoiceBased() ||
        channel.guildId !== interaction.guildId
      ) {
        return interaction.editReply(
          'No encuentro ese canal de voz. Comprueba el ID.'
        );
      }

      const permissions = channel.permissionsFor(client.user);

      if (!permissions?.has(['ViewChannel', 'Connect'])) {
        return interaction.editReply(
          'Necesito los permisos Ver canal y Conectarse.'
        );
      }

      // Eliminar una conexión anterior
      const existing = getVoiceConnection(interaction.guildId);

      if (existing) {
        existing.destroy();
      }

      console.log(`Intentando conectar a ${channel.name}...`);

      const connection = joinVoiceChannel({
  channelId: channel.id,
  guildId: interaction.guildId,
  adapterCreator: interaction.guild.voiceAdapterCreator,
  selfDeaf: true,
  selfMute: true,
  debug: true
});

connection.on('debug', message => {
  console.log(`[VOICE DEBUG] ${message}`);
});

      // Registrar cambios de estado
      connection.on('stateChange', (oldState, newState) => {
        console.log(
          `Voz: ${oldState.status} -> ${newState.status}`
        );
      });

      connection.on('error', error => {
        console.error('Error de conexión de voz:', error);
      });

      // Intentar recuperar conexiones interrumpidas
      connection.on('stateChange', async (_oldState, newState) => {
        if (newState.status !== VoiceConnectionStatus.Disconnected) {
          return;
        }

        console.log('Conexión interrumpida. Intentando recuperar...');

        try {
          await Promise.race([
            entersState(
              connection,
              VoiceConnectionStatus.Signalling,
              5_000
            ),
            entersState(
              connection,
              VoiceConnectionStatus.Connecting,
              5_000
            )
          ]);

          console.log('Intento de reconexión en marcha.');
        } catch {
          console.log('No se pudo recuperar la conexión.');

          if (getVoiceConnection(interaction.guildId) === connection) {
            connection.destroy();
          }
        }
      });

      try {
        await entersState(
          connection,
          VoiceConnectionStatus.Ready,
          30_000
        );

        console.log('VoiceKeeper conectado correctamente.');

        return interaction.editReply(
          `¡Conectado a **${channel.name}**! Permaneceré en silencio mientras el proceso esté activo.`
        );

      } catch (error) {
        console.error('No se alcanzó el estado Ready:', error);

        if (getVoiceConnection(interaction.guildId) === connection) {
          connection.destroy();
        }

        return interaction.editReply(
          'No pude establecer la conexión de voz. Revisa los registros de Railway.'
        );
      }

    } catch (error) {
      console.error('Error en /join:', error);

      return interaction.editReply(
        'Ocurrió un error al intentar conectarme. Revisa los registros.'
      );
    }
  }

  if (interaction.commandName === 'leave') {
    const connection = getVoiceConnection(interaction.guildId);

    if (!connection) {
      return interaction.editReply(
        'No estoy conectado a ningún canal de voz.'
      );
    }

    connection.destroy();

    console.log('VoiceKeeper se desconectó manualmente.');

    return interaction.editReply(
      'Me he desconectado del canal de voz.'
    );
  }
});

// Iniciar bot
(async () => {
  try {
    await registerCommands();
    await client.login(DISCORD_TOKEN);
  } catch (error) {
    console.error('Error al iniciar VoiceKeeper:', error);
    process.exit(1);
  }
})();
