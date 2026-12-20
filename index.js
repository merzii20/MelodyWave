
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType
} = require("@discordjs/voice");

const { spawn } = require("child_process");
const ffmpeg = require("ffmpeg-static");
const path = require("path");
const fs = require("fs");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

const music = new Map();

const commands = [
  new SlashCommandBuilder()
    .setName("play")
    .setDescription("Jouer une musique MP3")
    .addStringOption(option =>
      option.setName("nom")
        .setDescription("Nom du fichier MP3")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Arrêter la musique")
];

async function start() {
  const rest = new REST({ version: "10" })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    { body: commands.map(command => command.toJSON()) }
  );

  await client.login(process.env.DISCORD_TOKEN);
}

client.once("ready", () => {
  console.log("MelodyWave est en ligne !");
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "play") {
    const voiceChannel = interaction.member.voice.channel;

    if (!voiceChannel) {
      return interaction.reply({
        content: "Rejoins un salon vocal d'abord !",
        ephemeral: true
      });
    }

    const name = interaction.options.getString("nom");
    const safeName = path.basename(name);

    if (safeName !== name || !safeName.endsWith(".mp3")) {
      return interaction.reply({
        content: "Indique un fichier MP3 valide.",
        ephemeral: true
      });
    }

    const file = path.join(__dirname, "music", safeName);

    if (!fs.existsSync(file)) {
      return interaction.reply({
        content: "Fichier introuvable dans le dossier music.",
        ephemeral: true
      });
    }

    await interaction.deferReply();

    const old = music.get(interaction.guildId);
    if (old) {
      old.process.kill();
      old.player.stop();
      old.connection.destroy();
    }

    const connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: interaction.guildId,
      adapterCreator: interaction.guild.voiceAdapterCreator
    });

    const player = createAudioPlayer();

    const process = spawn(ffmpeg, [
      "-i", file,
      "-f", "s16le",
      "-ar", "48000",
      "-ac", "2",
      "pipe:1"
    ]);

    const resource = createAudioResource(process.stdout, {
      inputType: StreamType.Raw
    });

    player.play(resource);
    connection.subscribe(player);

    music.set(interaction.guildId, {
      connection,
      player,
      process
    });

    player.once(AudioPlayerStatus.Idle, () => {
      process.kill();
      connection.destroy();
      music.delete(interaction.guildId);
    });

    process.on("error", () => {
      interaction.followUp("Erreur lors du lancement de la musique.");
    });

    await interaction.editReply(`🎵 Lecture de **${safeName}** !`);
  }

  if (interaction.commandName === "stop") {
    const current = music.get(interaction.guildId);

    if (!current) {
      return interaction.reply("Aucune musique en cours.");
    }

    current.process.kill();
    current.player.stop();
    current.connection.destroy();
    music.delete(interaction.guildId);

    await interaction.reply("⏹️ Musique arrêtée !");
  }
});

start().catch(console.error);
