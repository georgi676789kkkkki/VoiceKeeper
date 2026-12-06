require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, MessageFlags } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection, VoiceConnectionStatus, entersState } = require('@discordjs/voice');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Faltan DISCORD_TOKEN, CLIENT_ID o GUILD_ID en las variables de entorno.');
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('Conecta VoiceKeeper a un canal de voz por su ID.')
    .addStringOption(option => option.setName('canal_id').setDescription('ID del canal de voz').setRequired(true)),
  new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Desconecta VoiceKeeper del canal de voz.')
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log('Comandos /join y /leave registrados.');
}

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });

client.once('ready', () => console.log(`VoiceKeeper conectado como ${client.user.tag}`));

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.inGuild()) {
    return interaction.reply({ content: 'Este comando solo funciona dentro de un servidor.', flags: MessageFlags.Ephemeral });
  }

  if (interaction.commandName === 'join') {
    const channelId = interaction.options.getString('canal_id', true).trim();
    const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isVoiceBased() || channel.guildId !== interaction.guildId) {
      return interaction.reply({ content: 'No encuentro ese canal de voz en este servidor. Revisa el ID y los permisos.', flags: MessageFlags.Ephemeral });
    }
    const permissions = channel.permissionsFor(client.user);
    if (!permissions?.has(['ViewChannel', 'Connect'])) {
      return interaction.reply({ content: 'Necesito los permisos Ver canal y Conectarse en ese canal.', flags: MessageFlags.Ephemeral });
    }

    const existing = getVoiceConnection(interaction.guildId);
    if (existing) existing.destroy();

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: interaction.guildId,
      adapterCreator: interaction.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    connection.on('stateChange', async (_oldState, newState) => {
      if (newState.status === VoiceConnectionStatus.Disconnected) {
        try {
          await Promise.race([
            entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
            entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
          ]);
        } catch {
          // A new /join may be needed if Discord or the host ends the connection.
          if (getVoiceConnection(interaction.guildId) === connection) connection.destroy();
        }
      }
    });

    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
      return interaction.reply({ content: `Estoy conectado a **${channel.name}** y permaneceré en silencio mientras el proceso esté en línea.`, flags: MessageFlags.Ephemeral });
    } catch {
      connection.destroy();
      return interaction.reply({ content: 'No pude conectar. Comprueba los permisos del canal y vuelve a intentarlo.', flags: MessageFlags.Ephemeral });
    }
  }

  if (interaction.commandName === 'leave') {
    const connection = getVoiceConnection(interaction.guildId);
    if (!connection) return interaction.reply({ content: 'No estoy conectado a ningún canal de voz.', flags: MessageFlags.Ephemeral });
    connection.destroy();
    return interaction.reply({ content: 'Me he desconectado del canal de voz.', flags: MessageFlags.Ephemeral });
  }
});

(async () => {
  try {
    await registerCommands();
    await client.login(DISCORD_TOKEN);
  } catch (error) {
    console.error('Error al iniciar VoiceKeeper:', error);
    process.exit(1);
  }
})();
