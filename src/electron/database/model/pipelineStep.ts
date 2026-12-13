import { DataTypes, Sequelize } from "sequelize";
import { StepType, PipelineOnStepFailure } from "@/electron/type";

export default (db: Sequelize) =>
  db.define(
    "PipelineStep",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      type: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: StepType.WORKFLOW,
      },
      campaignId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      workflowId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      agentProfileId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      pipelineId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      isEnabled: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: true,
      },
      handoffToNext: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      onStepFailure: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: PipelineOnStepFailure.STOP,
      },
      encryptKey: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      timeout: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      order: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      prompt: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      notifyPlatform: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      notifyOnlyIfAgentSays: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      toolContextJson: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      useOutputFromPrev: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      conditionType: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: "none",
      },
      conditionPrompt: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      maxRetries: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 0,
      },
      retryDelayMinutes: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 5,
      },
      llmProvider: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      memoryFileKey: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      createAt: { type: DataTypes.INTEGER, allowNull: false },
      updateAt: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      timestamps: false,
      indexes: [{ fields: ["campaignId", "workflowId"] }],
    },
  );
