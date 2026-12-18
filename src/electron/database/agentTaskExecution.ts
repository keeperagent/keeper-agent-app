import { Op } from "sequelize";
import { AgentTaskExecutionStatus, IAgentTaskExecution } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { AgentTaskExecutionModel, AgentTaskModel } from "./index";

const formatAgentTaskExecution = (row: any): IAgentTaskExecution =>
  row.toJSON() as IAgentTaskExecution;

class AgentTaskExecutionDB {
  createExecution = async (
    data: Partial<IAgentTaskExecution>,
  ): Promise<[IAgentTaskExecution | null, Error | null]> => {
    try {
      const now = Date.now();
      const record = await AgentTaskExecutionModel.create({
        ...data,
        id: undefined,
        createAt: now,
        updateAt: now,
      } as any);
      return [formatAgentTaskExecution(record), null];
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.createExecution() error: ${err?.message}`,
      });
      return [null, err];
    }
  };

  updateExecution = async (
    id: number,
    data: Partial<IAgentTaskExecution>,
  ): Promise<Error | null> => {
    try {
      await AgentTaskExecutionModel.update(
        { ...data, id: undefined, updateAt: Date.now() } as any,
        { where: { id } },
      );
      return null;
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.updateExecution() error: ${err?.message}`,
      });
      return err;
    }
  };

  // attempts of one task, oldest first
  getListByTask = async (taskId: number): Promise<IAgentTaskExecution[]> => {
    try {
      const listRow: any[] = await AgentTaskExecutionModel.findAll({
        where: { taskId },
        order: [["createAt", "ASC"]],
        raw: false,
      });
      return listRow.map((row) => formatAgentTaskExecution(row));
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.getListByTask() error: ${err?.message}`,
      });
      return [];
    }
  };

  // attempts this agent ran, newest first. `beforeCreateAt` is the cursor.
  getListByAgentProfile = async (
    agentProfileId: number,
    limit: number,
    beforeCreateAt?: number,
  ): Promise<IAgentTaskExecution[]> => {
    try {
      const where: any = { agentProfileId };
      if (beforeCreateAt) {
        where.createAt = { [Op.lt]: beforeCreateAt };
      }
      const listRow: any[] = await AgentTaskExecutionModel.findAll({
        where,
        include: [{ model: AgentTaskModel, as: "task", required: false }],
        order: [
          ["createAt", "DESC"],
          ["id", "DESC"],
        ],
        limit,
        raw: false,
      });
      return listRow.map((row) => formatAgentTaskExecution(row));
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.getListByAgentProfile() error: ${err?.message}`,
      });
      return [];
    }
  };

  // the app closed while these were running: they will never finish
  recoverOnStartup = async (): Promise<void> => {
    try {
      const now = Date.now();
      await AgentTaskExecutionModel.update(
        {
          status: AgentTaskExecutionStatus.INTERRUPTED,
          errorMessage: "App restarted while running",
          finishedAt: now,
          updateAt: now,
        } as any,
        { where: { status: AgentTaskExecutionStatus.RUNNING } },
      );
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.recoverOnStartup() error: ${err?.message}`,
      });
    }
  };

  deleteOlderThan = async (timestamp: number): Promise<void> => {
    try {
      // running or paused attempts can still finish, never delete them
      await AgentTaskExecutionModel.destroy({
        where: {
          createAt: { [Op.lt]: timestamp },
          status: {
            [Op.notIn]: [
              AgentTaskExecutionStatus.RUNNING,
              AgentTaskExecutionStatus.PAUSED,
            ],
          },
        },
      });
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.deleteOlderThan() error: ${err?.message}`,
      });
    }
  };

  deleteByAgentProfileId = async (agentProfileId: number): Promise<void> => {
    try {
      await AgentTaskExecutionModel.destroy({ where: { agentProfileId } });
    } catch (err: any) {
      logEveryWhere({
        message: `AgentTaskExecutionDB.deleteByAgentProfileId() error: ${err?.message}`,
      });
    }
  };
}

export const agentTaskExecutionDB = new AgentTaskExecutionDB();
