import { useEffect, useState } from "react";
import { Button, message } from "antd";
import { IAgentProfile } from "@/electron/type";
import { useUpdateAgentProfile } from "@/hook/agentProfile";
import { useTranslation } from "@/hook/useTranslation";
import PromptEditor from "../PromptEditor";

type Props = {
  profile: IAgentProfile;
};

const SystemPromptTab = ({ profile }: Props) => {
  const { translate } = useTranslation();
  const isWorkflowAgent = Boolean(profile.isWorkflowAgent);
  const savedPrompt = profile.systemPrompt || "";
  const [draft, setDraft] = useState(savedPrompt);
  const { updateAgentProfile, loading, isSuccess } = useUpdateAgentProfile();

  useEffect(() => {
    setDraft(savedPrompt);
  }, [profile.id]);

  useEffect(() => {
    if (isSuccess) {
      message.success(
        translate(
          isWorkflowAgent
            ? "agent.customInstructionsSaved"
            : "agent.systemPromptSaved",
        ),
      );
    }
  }, [isSuccess]);

  const onSave = () => {
    updateAgentProfile({ ...profile, systemPrompt: draft });
  };

  return (
    <PromptEditor
      value={draft}
      onChange={setDraft}
      note={
        isWorkflowAgent ? translate("agent.customInstructionsHelp") : undefined
      }
      action={
        <Button
          type="primary"
          size="middle"
          loading={loading}
          disabled={draft === savedPrompt}
          onClick={onSave}
          style={{ marginLeft: "auto" }}
        >
          {translate("button.save")}
        </Button>
      }
    />
  );
};

export default SystemPromptTab;
