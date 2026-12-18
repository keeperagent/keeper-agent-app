import { DataTypes, Sequelize } from "sequelize";

export default (db: Sequelize) =>
  db.define(
    "PipelineExecutionStep",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      pipelineExecutionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      pipelineStepId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      stepType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      workflowId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      campaignId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      result: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      outputs: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      profileTotal: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      profileSuccess: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      profileFailed: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      toolCalls: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      isTruncated: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      startedAt: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      finishedAt: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      createAt: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      updateAt: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      timestamps: false,
      indexes: [
        { fields: ["pipelineExecutionId"] },
        { fields: ["pipelineStepId", "createAt"] },
        { fields: ["workflowId", "campaignId", "createAt"] },
      ],
    },
  );
