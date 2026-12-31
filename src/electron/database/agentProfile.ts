import _ from "lodash";
import {
  IAgentProfile,
  IAgentProfileListItem,
  IGetListResponse,
} from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import {
  formatDBResponse,
  formatAgentProfile,
} from "@/electron/service/formatData";
import { encryptionService } from "@/electron/service/encrypt";
import { AGENT_CHAT_ID, chatHistoryDB } from "./chatHistory";
import { chatTopicDB } from "./chatTopic";
import {
  AgentProfileModel,
  AgentTaskModel,
  CampaignModel,
  PipelineStepModel,
} from "./index";

const WORKFLOW_AGENT_NAME = "Workflow Agent";
const NOT_WORKFLOW_AGENT = { isWorkflowAgent: false };

class AgentProfileDB {
  private _mainAgentReadyPromise: Promise<void> | null = null;
  private _workflowAgentReadyPromise: Promise<void> | null = null;

  async getListAgentProfile(
    page: number,
    pageSize: number,
    searchText?: string,
    isActive?: boolean,
    includeWorkflowAgent?: boolean,
  ): Promise<[IGetListResponse<IAgentProfile> | null, Error | null]> {
    try {
      const { Op } = await import("sequelize");
      let condition: any = { ...NOT_WORKFLOW_AGENT };
      if (includeWorkflowAgent) {
        await this.initWorkflowAgent();
        condition = {};
      }
      if (searchText) {
        condition.name = { [Op.like]: `%${searchText}%` };
      }
      if (isActive !== undefined) {
        condition.isActive = isActive;
      }

      const totalDataAwait = AgentProfileModel.count({ where: condition });
      const listDataAwait = AgentProfileModel.findAll({
        order: [
          ["isMainAgent", "DESC"],
          ["isWorkflowAgent", "DESC"],
          ["createAt", "DESC"],
        ],
        ...(searchText
          ? {}
          : { limit: pageSize, offset: (page - 1) * pageSize }),
        where: condition,
        include: [
          { model: CampaignModel, as: "campaign", attributes: ["id", "name"] },
        ],
      });

      const [totalData, listData]: any = await Promise.all([
        totalDataAwait,
        listDataAwait,
      ]);

      const profileIds: number[] = listData?.map((item: any) => item.id) || [];
      const taskCountRows: any[] = profileIds.length
        ? await AgentTaskModel.count({
            where: {
              assignedAgentId: { [Op.in]: profileIds },
            },
            group: ["assignedAgentId"],
          })
        : [];

      const taskCountMap: Record<number, number> = {};
      for (const row of taskCountRows) {
        taskCountMap[row.assignedAgentId] = Number(row.count);
      }
      const totalPage = Math.ceil(totalData / Number(pageSize));

      return [
        {
          data:
            listData?.map((item: any) => ({
              ...formatAgentProfile(item),
              taskCount: taskCountMap[item.id] || 0,
            })) || [],
          totalData,
          page,
          pageSize,
          totalPage,
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getListAgentProfile() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getListAgentProfileSortedByLastMessage(
    page: number,
    pageSize: number,
    searchText?: string,
  ): Promise<[IGetListResponse<IAgentProfileListItem> | null, Error | null]> {
    try {
      const { Op } = await import("sequelize");
      const condition: any = { isActive: true, ...NOT_WORKFLOW_AGENT };
      if (searchText) {
        condition.name = { [Op.like]: `%${searchText}%` };
      }

      const [profileRows, [lastMessageByAgentProfileId]] = await Promise.all([
        AgentProfileModel.findAll({
          where: condition,
          attributes: ["id", "name", "description", "isMainAgent"],
          raw: true,
        }),
        chatHistoryDB.getLastMessagePerAgentProfile(AGENT_CHAT_ID),
      ]);

      const rows = profileRows as any[];
      // the main agent is always first, then the newest message, then the name
      const sortedRows = [...rows].sort((rowA, rowB) => {
        if (Boolean(rowA.isMainAgent) !== Boolean(rowB.isMainAgent)) {
          return rowA.isMainAgent ? -1 : 1;
        }
        const lastMessageA = lastMessageByAgentProfileId[rowA.id];
        const lastMessageB = lastMessageByAgentProfileId[rowB.id];
        if (lastMessageA && lastMessageB) {
          return lastMessageB.timestamp - lastMessageA.timestamp;
        }
        if (lastMessageA) {
          return -1;
        }
        if (lastMessageB) {
          return 1;
        }
        return (rowA.name || "").localeCompare(rowB.name || "");
      });

      const totalData = sortedRows.length;
      const start = (page - 1) * pageSize;
      const data: IAgentProfileListItem[] = sortedRows
        .slice(start, start + pageSize)
        .map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description,
          isMainAgent: Boolean(row.isMainAgent),
          lastMessage: lastMessageByAgentProfileId[row.id] || null,
        }));

      return [
        {
          data,
          totalData,
          page,
          pageSize,
          totalPage: Math.ceil(totalData / pageSize),
        },
        null,
      ];
    } catch (err: any) {
      logEveryWhere({
        message: `getListAgentProfileSortedByLastMessage() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getOneAgentProfile(
    id: number,
  ): Promise<[IAgentProfile | null, Error | null]> {
    try {
      const data = await AgentProfileModel.findOne({
        where: { id },
        include: [
          { model: CampaignModel, as: "campaign", attributes: ["id", "name"] },
        ],
      });

      if (!data) {
        return [null, null];
      }
      const formatted: any = formatAgentProfile(data?.toJSON());

      return [formatted as IAgentProfile, null];
    } catch (err: any) {
      logEveryWhere({
        message: `getOneAgentProfile() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async createAgentProfile(
    data: Partial<IAgentProfile>,
  ): Promise<[IAgentProfile | null, Error | null]> {
    try {
      const row = await AgentProfileModel.create(
        {
          ...data,
          isMainAgent: Boolean(data?.isMainAgent),
          isWorkflowAgent: Boolean(data?.isWorkflowAgent),
          allowedBaseTools: JSON.stringify(data?.allowedBaseTools || []),
          allowedMcpServerIds: JSON.stringify(data?.allowedMcpServerIds || []),
          allowedSkillIds: JSON.stringify(data?.allowedSkillIds || []),
          allowedSubAgentIds: JSON.stringify(data?.allowedSubAgentIds || []),
          profileIds: JSON.stringify(data?.profileIds || []),
          encryptKey: data?.encryptKey
            ? encryptionService.encryptData(data.encryptKey)
            : "",
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        } as any,
        { raw: false },
      );

      return [formatAgentProfile(row?.toJSON()), null];
    } catch (err: any) {
      logEveryWhere({
        message: `createAgentProfile() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async updateAgentProfile(
    data: IAgentProfile,
  ): Promise<[IAgentProfile | null, Error | null]> {
    try {
      const updateData: any = _.omit(
        {
          ...data,
          allowedBaseTools: JSON.stringify(data?.allowedBaseTools || []),
          allowedMcpServerIds: JSON.stringify(data?.allowedMcpServerIds || []),
          allowedSkillIds: JSON.stringify(data?.allowedSkillIds || []),
          allowedSubAgentIds: JSON.stringify(data?.allowedSubAgentIds || []),
          profileIds: JSON.stringify(data?.profileIds || []),
          updateAt: new Date().getTime(),
        },
        // only initWorkflowAgent sets the flag
        ["id", "encryptKey", "hasEncryptKey", "isWorkflowAgent"],
      );

      if (data?.encryptKey !== undefined) {
        updateData.encryptKey = data.encryptKey
          ? encryptionService.encryptData(data.encryptKey)
          : "";
      }

      await AgentProfileModel.update(updateData, {
        where: { id: data?.id },
      });

      return await this.getOneAgentProfile(data?.id!);
    } catch (err: any) {
      logEveryWhere({
        message: `updateAgentProfile() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getActiveAgentProfiles(): Promise<[IAgentProfile[], Error | null]> {
    try {
      const list = await AgentProfileModel.findAll({
        where: { isActive: true, ...NOT_WORKFLOW_AGENT },
      });
      return [list.map((item: any) => formatAgentProfile(item.toJSON())), null];
    } catch (err: any) {
      logEveryWhere({
        message: `getActiveAgentProfiles() error: ${err?.message}`,
      });
      return [[], err];
    }
  }

  async getEncryptKey(id: number): Promise<[string | null, Error | null]> {
    try {
      const data = await AgentProfileModel.findOne({
        where: { id },
        attributes: ["encryptKey"],
        raw: false,
      });
      const formatedData = formatDBResponse(data as any);
      if (!formatedData?.encryptKey) {
        return ["", null];
      }
      return [
        encryptionService.decryptData(formatedData.encryptKey) || "",
        null,
      ];
    } catch (err: any) {
      return [null, err];
    }
  }

  async deleteAgentProfile(
    listId: number[],
  ): Promise<[number | null, Error | null]> {
    try {
      await PipelineStepModel.update(
        { agentProfileId: null },
        { where: { agentProfileId: listId } },
      );
      const listProfile: any[] = await AgentProfileModel.findAll({
        attributes: ["id"],
        where: { id: listId, isMainAgent: false, isWorkflowAgent: false },
        raw: true,
      });
      const listDeletedId = listProfile.map(({ id }) => id);
      await chatTopicDB.deleteTopicOfAgents(listDeletedId);
      const count = await AgentProfileModel.destroy({
        where: { id: listDeletedId },
      });
      return [count, null];
    } catch (err: any) {
      logEveryWhere({
        message: `deleteAgentProfile() error: ${err?.message}`,
      });
      return [null, err];
    }
  }

  async getMainAgentProfile(): Promise<IAgentProfile | null> {
    try {
      const data = await AgentProfileModel.findOne({
        where: { isMainAgent: true },
      });
      if (!data) {
        return null;
      }
      return formatAgentProfile(data.toJSON());
    } catch (err: any) {
      logEveryWhere({
        message: `getMainAgentProfile() error: ${err?.message}`,
      });
      return null;
    }
  }

  initMainAgent(): Promise<void> {
    if (!this._mainAgentReadyPromise) {
      this._mainAgentReadyPromise = (async () => {
        try {
          const existing = await AgentProfileModel.findOne({
            where: { isMainAgent: true },
          });
          if (existing) {
            return;
          }
          await this.createAgentProfile({
            name: "Main Agent",
            description: "The built-in main agent",
            isMainAgent: true,
            isActive: true,
          });
        } catch (err: any) {
          logEveryWhere({ message: `initMainAgent() error: ${err?.message}` });
        }
      })();
    }
    return this._mainAgentReadyPromise;
  }

  async getWorkflowAgentProfile(): Promise<IAgentProfile | null> {
    try {
      await this.initWorkflowAgent();
      const data = await AgentProfileModel.findOne({
        where: { isWorkflowAgent: true },
      });
      if (!data) {
        return null;
      }
      return formatAgentProfile(data.toJSON());
    } catch (err: any) {
      logEveryWhere({
        message: `getWorkflowAgentProfile() error: ${err?.message}`,
      });
      return null;
    }
  }

  initWorkflowAgent(): Promise<void> {
    if (!this._workflowAgentReadyPromise) {
      this._workflowAgentReadyPromise = (async () => {
        try {
          const existing = await AgentProfileModel.findOne({
            where: { isWorkflowAgent: true },
          });
          if (existing) {
            return;
          }
          const nameTaken = await AgentProfileModel.findOne({
            where: { name: WORKFLOW_AGENT_NAME },
          });
          const [, err] = await this.createAgentProfile({
            name: nameTaken
              ? `${WORKFLOW_AGENT_NAME} (built-in)`
              : WORKFLOW_AGENT_NAME,
            description: "Builds and edits workflows from a description",
            isWorkflowAgent: true,
            isActive: true,
          });
          if (err) {
            throw err;
          }
        } catch (err: any) {
          this._workflowAgentReadyPromise = null;
          logEveryWhere({
            message: `initWorkflowAgent() error: ${err?.message}`,
          });
        }
      })();
    }

    return this._workflowAgentReadyPromise;
  }
}

const agentProfileDB = new AgentProfileDB();
export { agentProfileDB };
