
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder
} = require("discord.js");

const bot = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const commands = [
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Tester MelodyWave"),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Voir les commandes")
];

bot.once("ready", () => {
  console.log("🎵 MelodyWave est connecté !");
});

bot.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "ping") {
    await interaction.reply("🎧 MelodyWave fonctionne !");
  }

  if (interaction.commandName === "help") {
    await interaction.reply(
      "🎵 MelodyWave : bientôt disponible !"
    );
  }
});

async function start() {
  const rest = new REST({ version: "10" })
    .setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(
      process.env.CLIENT_ID,
      process.env.GUILD_ID
    ),
    { body: commands.map(c => c.toJSON()) }
  );

  await bot.login(process.env.DISCORD_TOKEN);
}

start().catch(console.error);
