import { DataTypes, Sequelize } from "sequelize";

export default (db: Sequelize) =>
  db.define(
    "PipelineExecution",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },
      pipelineId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      workflowId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      campaignId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      triggerType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      scheduleId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      scheduleStepId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      skipReason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      startedAt: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      finishedAt: {
        type: DataTypes.INTEGER,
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
      agentRuns: {
        type: DataTypes.TEXT, // JSON, IWorkflowAgentRun[]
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
        { fields: ["pipelineId", "campaignId", "createAt"] },
        { fields: ["workflowId", "campaignId", "createAt"] },
        { fields: ["scheduleId", "createAt"] },
        { fields: ["scheduleStepId"] },
        { fields: ["status"] },
        { fields: ["createAt"] },
      ],
    },
  );
