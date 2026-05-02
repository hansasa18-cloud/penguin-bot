require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  SlashCommandBuilder,
  REST,
  Routes,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ],
  partials: [Partials.Channel]
});

let joinLogChannelId = null;
let leaveLogChannelId = null;
const emojiRoles = new Map();

const BLACK = "#2B2D31"; // 🔥 다크 블랙톤

client.once("ready", async () => {
  console.log(`${client.user.tag} 실행됨`);

  const commands = [
    new SlashCommandBuilder()
      .setName("패널")
      .setDescription("펭귄봇 패널을 엽니다.")
      .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
  ].map(c => c.toJSON());

  const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

  await rest.put(
    Routes.applicationCommands(process.env.CLIENT_ID),
    { body: commands }
  );

  console.log("슬래시 명령어 등록 완료");
});

client.on("interactionCreate", async interaction => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "패널") {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return interaction.reply({ content: "❌ 관리자만 사용 가능합니다.", ephemeral: true });
      }

      const embed = new EmbedBuilder()
        .setColor(BLACK)
        .setTitle("🖤 펭귄봇 패널")
        .setDescription(
          "**━━━━━━━━━━━━━━━━━━**\n" +
          "⚙️ 이모지 역할 설정\n" +
          "📜 입장 / 퇴장 로그 설정\n" +
          "**━━━━━━━━━━━━━━━━━━**"
        );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("open_emoji_role_modal")
          .setLabel("이모지 역할")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId("open_log_panel")
          .setLabel("입퇴장 로그")
          .setStyle(ButtonStyle.Secondary)
      );

      return interaction.reply({ embeds: [embed], components: [row] });
    }
  }

  if (interaction.isButton()) {
    const adminOnly = [
      "open_emoji_role_modal",
      "open_log_panel",
      "open_join_log_modal",
      "open_leave_log_modal"
    ];

    if (adminOnly.includes(interaction.customId)) {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return interaction.reply({ content: "❌ 관리자만 사용 가능", ephemeral: true });
      }
    }

    if (interaction.customId === "open_log_panel") {
      const embed = new EmbedBuilder()
        .setColor(BLACK)
        .setTitle("📜 로그 설정")
        .setDescription("입장 / 퇴장 로그를 설정하세요.");

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("open_join_log_modal")
          .setLabel("입장 로그")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId("open_leave_log_modal")
          .setLabel("퇴장 로그")
          .setStyle(ButtonStyle.Secondary)
      );

      return interaction.reply({
        embeds: [embed],
        components: [row],
        ephemeral: true
      });
    }

    if (interaction.customId === "open_join_log_modal") {
      const modal = new ModalBuilder()
        .setCustomId("join_log_modal")
        .setTitle("입장 로그");

      const input = new TextInputBuilder()
        .setCustomId("channel_id")
        .setLabel("채널 ID 입력")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (interaction.customId === "open_leave_log_modal") {
      const modal = new ModalBuilder()
        .setCustomId("leave_log_modal")
        .setTitle("퇴장 로그");

      const input = new TextInputBuilder()
        .setCustomId("channel_id")
        .setLabel("채널 ID 입력")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    if (interaction.customId === "open_emoji_role_modal") {
      const modal = new ModalBuilder()
        .setCustomId("emoji_role_modal")
        .setTitle("이모지 역할 설정");

      const channelInput = new TextInputBuilder()
        .setCustomId("channel_id")
        .setLabel("채널 ID")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const roleInput = new TextInputBuilder()
        .setCustomId("role_id")
        .setLabel("역할 ID")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const emojiInput = new TextInputBuilder()
        .setCustomId("emoji")
        .setLabel("이모지 입력")
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const imageInput = new TextInputBuilder()
        .setCustomId("image_url")
        .setLabel("GIF / 이미지 링크")
        .setStyle(TextInputStyle.Short)
        .setRequired(false);

      modal.addComponents(
        new ActionRowBuilder().addComponents(channelInput),
        new ActionRowBuilder().addComponents(roleInput),
        new ActionRowBuilder().addComponents(emojiInput),
        new ActionRowBuilder().addComponents(imageInput)
      );

      return interaction.showModal(modal);
    }

    if (interaction.customId.startsWith("give_role_")) {
      const data = emojiRoles.get(interaction.customId);
      const role = interaction.guild.roles.cache.get(data.roleId);

      if (!role) return;

      if (interaction.member.roles.cache.has(role.id)) {
        await interaction.member.roles.remove(role);
        return interaction.reply({ content: "🖤 역할 제거됨", ephemeral: true });
      } else {
        await interaction.member.roles.add(role);
        return interaction.reply({ content: "🖤 역할 지급됨", ephemeral: true });
      }
    }
  }

  if (interaction.isModalSubmit()) {
    if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return interaction.reply({ content: "❌ 관리자만 가능", ephemeral: true });
    }

    if (interaction.customId === "join_log_modal") {
      joinLogChannelId = interaction.fields.getTextInputValue("channel_id");
      return interaction.reply({ content: "입장 로그 설정 완료", ephemeral: true });
    }

    if (interaction.customId === "leave_log_modal") {
      leaveLogChannelId = interaction.fields.getTextInputValue("channel_id");
      return interaction.reply({ content: "퇴장 로그 설정 완료", ephemeral: true });
    }

    if (interaction.customId === "emoji_role_modal") {
      const channelId = interaction.fields.getTextInputValue("channel_id");
      const roleId = interaction.fields.getTextInputValue("role_id");
      const emoji = interaction.fields.getTextInputValue("emoji");
      const imageUrl = interaction.fields.getTextInputValue("image_url");

      const channel = interaction.guild.channels.cache.get(channelId);
      if (!channel) return;

      const id = `give_role_${Date.now()}`;
      emojiRoles.set(id, { roleId });

      const embed = new EmbedBuilder()
        .setColor(BLACK)
        .setTitle("🖤 인증 패널")
        .setDescription("이모지를 눌러 인증하세요.");

      if (imageUrl && imageUrl.startsWith("http")) {
        embed.setImage(imageUrl);
      }

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(id)
          .setEmoji(emoji)
          .setStyle(ButtonStyle.Secondary)
      );

      await channel.send({ embeds: [embed], components: [row] });

      return interaction.reply({
        content: "🖤 인증 패널 생성 완료",
        ephemeral: true
      });
    }
  }
});

client.on("guildMemberAdd", async member => {
  if (!joinLogChannelId) return;

  const channel = member.guild.channels.cache.get(joinLogChannelId);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setColor(BLACK)
    .setTitle("🖤 멤버 입장")
    .setDescription(`${member.user} 님이 입장했습니다.`)
    .setThumbnail(member.user.displayAvatarURL())
    .setTimestamp();

  channel.send({ embeds: [embed] });
});

client.on("guildMemberRemove", async member => {
  if (!leaveLogChannelId) return;

  const channel = member.guild.channels.cache.get(leaveLogChannelId);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setColor(BLACK)
    .setTitle("🖤 멤버 퇴장")
    .setDescription(`${member.user.tag} 님이 나갔습니다.`)
    .setTimestamp();

  channel.send({ embeds: [embed] });
});

client.login(process.env.TOKEN);
