import { DataTypes, Sequelize } from "sequelize";

export default (db: Sequelize) =>
  db.define(
    "TokenInfo",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },

      chainId: { type: DataTypes.STRING, allowNull: false },
      address: { type: DataTypes.STRING, allowNull: false }, // lowercase on EVM chains
      isToken: { type: DataTypes.BOOLEAN, allowNull: false },
      symbol: { type: DataTypes.STRING, allowNull: true },
      name: { type: DataTypes.STRING, allowNull: true },
      decimals: { type: DataTypes.INTEGER, allowNull: true },
      tokenProgram: { type: DataTypes.STRING, allowNull: true }, // Solana only
      logo: { type: DataTypes.STRING, allowNull: true },

      lastUsedAt: { type: DataTypes.INTEGER, allowNull: false },
      createAt: { type: DataTypes.INTEGER, allowNull: false },
      updateAt: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      timestamps: false,
      indexes: [{ unique: true, fields: ["chainId", "address"] }],
    },
  );
