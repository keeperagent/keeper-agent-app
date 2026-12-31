import { DataTypes, Sequelize } from "sequelize";

// One agent has many topics, each topic is a separate chat
export default (db: Sequelize) =>
  db.define(
    "ChatTopic",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      agentProfileId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "",
      },
      // true after the user renamed it, the app must not change the title any more
      isTitleEdited: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      // JSON of IChatTopicContext: the chain, token, campaign and wallets of the last message
      context: {
        type: DataTypes.TEXT,
        allowNull: true,
        defaultValue: null,
      },
      // The id of the last message that was used to update the memory file
      learnedUpTo: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      lastMessageAt: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      createdAt: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      timestamps: false,
      indexes: [{ fields: ["agentProfileId", "lastMessageAt"] }],
    },
  );
