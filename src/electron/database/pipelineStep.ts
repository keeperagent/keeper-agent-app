import _ from "lodash";
import { Transaction } from "sequelize";
import { IPipelineStep } from "@/electron/type";
import { logEveryWhere } from "@/electron/service/util";
import { encryptionService } from "@/electron/service/encrypt";
import { formatDBResponse } from "@/electron/service/formatData";
import { PipelineStepModel } from "./index";

class PipelineStepDB {
  createStep = async (
    data: any,
    transaction?: Transaction,
  ): Promise<Error | null> => {
    try {
      await PipelineStepModel.create(
        {
          ...data,
          encryptKey: data?.encryptKey
            ? encryptionService.encryptData(data?.encryptKey)
            : "",
          createAt: new Date().getTime(),
          updateAt: new Date().getTime(),
        },
        { raw: false, transaction },
      );

      return null;
    } catch (err: any) {
      logEveryWhere({ message: `createStep() error: ${err?.message}` });
      return err;
    }
  };

  updateStep = async (
    data: IPipelineStep,
    transaction?: Transaction,
  ): Promise<Error | null> => {
    try {
      const updateData: any = _.omit(
        {
          ...data,
          updateAt: new Date().getTime(),
        },
        ["id", "encryptKey", "hasEncryptKey"],
      );

      // Only update encryptKey when explicitly provided
      if (data?.encryptKey !== undefined) {
        updateData.encryptKey = data.encryptKey
          ? encryptionService.encryptData(data.encryptKey)
          : "";
      }

      await PipelineStepModel.update(updateData, {
        where: { id: data?.id },
        transaction,
      });

      return null;
    } catch (err: any) {
      logEveryWhere({ message: `updateStep() error: ${err?.message}` });
      return err;
    }
  };

  getEncryptKey = async (
    id: number,
  ): Promise<[string | null, Error | null]> => {
    try {
      const data = await PipelineStepModel.findOne({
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
  };

  deleteStep = async (
    condition: any,
    transaction?: Transaction,
  ): Promise<Error | null> => {
    try {
      await PipelineStepModel.destroy({ where: condition, transaction });
      return null;
    } catch (err: any) {
      logEveryWhere({ message: `deleteStep() error: ${err?.message}` });
      return err;
    }
  };
}

const pipelineStepDB = new PipelineStepDB();
export { pipelineStepDB };
