import { DataTypes, Sequelize } from "sequelize";

export default (db: Sequelize) =>
  db.define(
    "Schedule",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      repeat: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      repeatPerDay: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      durationBetweenRun: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 0,
      },
      startTime: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      isCompleted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
      },
      lastEndTime: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 0,
      },
      isRunning: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: 0,
      },
      note: {
        type: DataTypes.STRING,
      },
      cronExpr: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isPaused: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      lastStartedAt: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      createAt: { type: DataTypes.INTEGER, allowNull: false },
      updateAt: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      timestamps: false,
      indexes: [
        { fields: ["isActive", "isRunning"] },
        { fields: ["startTime"] },
      ],
    },
  );
