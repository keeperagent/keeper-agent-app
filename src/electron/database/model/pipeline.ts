import { DataTypes, Sequelize } from "sequelize";
import { PipelineOnStepFailure } from "@/electron/type";

export default (db: Sequelize) =>
  db.define(
    "Pipeline",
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
      note: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      onStepFailure: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: PipelineOnStepFailure.STOP,
      },
      isRunning: {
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
    },
  );
