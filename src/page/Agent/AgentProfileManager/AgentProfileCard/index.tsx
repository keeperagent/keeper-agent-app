import { Fragment, useState } from "react";
import { Popconfirm } from "antd";
import { IAgentProfile, LLMProvider } from "@/electron/type";
import { TrashIcon } from "@/component/Icon";
import { trimText, formatTime } from "@/service/util";
import { useTranslation } from "@/hook/useTranslation";
import { EMPTY_STRING } from "@/config/constant";
import { LLM_PROVIDERS } from "@/config/llmProviders";
import Status from "@/component/Status";
import { listChainConfig } from "@/page/Agent/config";
import { AnimatedNumber } from "@/component";
import { OutlineButton } from "@/component/Button";
import { Wrapper, ProviderBadge } from "./style";

type Props = {
  profile: IAgentProfile;
  onEdit: (profile: IAgentProfile) => void;
  onDelete: (profile: IAgentProfile) => void;
  onOpenChat: (profile: IAgentProfile) => void;
  onChat?: (profile: IAgentProfile) => void;
};

const AgentProfileCard = (props: Props) => {
  const { profile, onEdit, onDelete, onOpenChat, onChat } = props;
  const { translate, locale } = useTranslation();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const provider = LLM_PROVIDERS.find(
    (item) => item.key === (profile?.llmProvider || LLMProvider.CLAUDE),
  );
  const providerLabel = provider?.label || EMPTY_STRING;
  const providerIcon = provider?.icon || EMPTY_STRING;
  const modelLabel = profile.llmModel
    ? trimText(profile.llmModel, 24)
    : EMPTY_STRING;

  const chainConfig = profile.chainKey
    ? listChainConfig.find(
        (config) => config.dexscreenerKey === profile.chainKey,
      ) || null
    : null;

  const isWorkflowAgent = Boolean(profile.isWorkflowAgent);
  const allowedToolCount = profile.allowedBaseTools?.length || 0;
  const allowedSkillCount = profile.allowedSkillIds?.length || 0;
  const taskCount = profile.taskCount || 0;

  return (
    <Wrapper className={deleteConfirmOpen ? "icons-pinned" : ""}>
      <div className="item-dots-row" aria-hidden>
        <div className="item-dots">
          <span className="item-dot item-dot-red" />
          <span className="item-dot item-dot-yellow" />
          <span className="item-dot item-dot-green" />
        </div>
      </div>

      <div
        className="item-top-bar"
        role="button"
        tabIndex={0}
        onClick={() => onEdit(profile)}
      >
        {chainConfig && (
          <img
            className="item-chain-logo"
            src={chainConfig.logo}
            alt={chainConfig.chainName}
          />
        )}

        <span className="item-name">{profile.name}</span>

        {profile.isMainAgent && (
          <span className="item-main-badge">
            {translate("agent.mainAgent")}
          </span>
        )}

        {isWorkflowAgent && (
          <span className="item-main-badge">
            {translate("agent.workflowAgentBadge")}
          </span>
        )}

        <Status
          content={
            profile.isActive ? translate("active") : translate("inActive")
          }
          isSuccess={Boolean(profile.isActive)}
          style={{ flexShrink: 0 }}
        />
      </div>

      <div
        className="item-center"
        role="button"
        tabIndex={0}
        onClick={() => onEdit(profile)}
      >
        {provider && (
          <div className="item-center-row">
            <ProviderBadge>
              {providerIcon && <img src={providerIcon} alt={providerLabel} />}
              <span className="provider-name">{providerLabel}</span>
              {modelLabel && <span className="model-name">{modelLabel}</span>}
            </ProviderBadge>
          </div>
        )}

        <div className="item-center-row">
          <span className="item-description">
            {profile.description || EMPTY_STRING}
          </span>
        </div>

        <div className="item-center-row">
          <div className="item-stats">
            <div className="item-stat">
              <span className="item-label">{translate("agent.tool")}</span>
              <span className="item-value">
                {allowedToolCount > 0 ? (
                  <AnimatedNumber value={allowedToolCount} />
                ) : (
                  translate("agent.allTools")
                )}
              </span>
            </div>

            <div className="item-stat">
              <span className="item-label">{translate("agent.skill")}</span>
              <span className="item-value">
                {allowedSkillCount > 0 ? (
                  <AnimatedNumber value={allowedSkillCount} />
                ) : (
                  translate("agent.allSkills")
                )}
              </span>
            </div>

            {!isWorkflowAgent && (
              <div className="item-stat">
                <span className="item-label">
                  {translate("sidebar.campaign")}
                </span>
                <span className="item-value">
                  {profile.campaign?.name || EMPTY_STRING}
                </span>
              </div>
            )}

            {taskCount > 0 && (
              <div className="item-stat">
                <span className="item-label">
                  {translate("agentTask.tasks")}
                </span>
                <span className="item-value">
                  <AnimatedNumber value={taskCount} />
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="item-bottom-bar">
        <span className="item-updated">
          {translate("updatedAt")}:{" "}
          {profile.updateAt != null
            ? formatTime(Number(profile.updateAt), locale)
            : EMPTY_STRING}
        </span>

        <div className="item-actions">
          {!profile.isMainAgent && !isWorkflowAgent && (
            <Fragment>
              <div className="item-icon-group">
                <Popconfirm
                  title={translate("confirmDelete")}
                  open={deleteConfirmOpen}
                  onOpenChange={setDeleteConfirmOpen}
                  onConfirm={() => onDelete(profile)}
                  okText={translate("yes")}
                  cancelText={translate("no")}
                >
                  <div
                    className="btn-icon btn-delete icon-motion"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <TrashIcon className="trash" />
                  </div>
                </Popconfirm>
              </div>

              <div className="item-actions-separator" />
            </Fragment>
          )}

          <OutlineButton
            text={translate("button.edit")}
            onClick={() => onEdit(profile)}
          />

          <OutlineButton
            text={translate("agent.openChat")}
            onClick={(e) => {
              e.stopPropagation();
              onOpenChat(profile);
            }}
          />

          {onChat && !isWorkflowAgent && (
            <OutlineButton
              variant="primary"
              text={translate("agent.chat")}
              onClick={(e) => {
                e.stopPropagation();
                onChat(profile);
              }}
            />
          )}
        </div>
      </div>
    </Wrapper>
  );
};

export default AgentProfileCard;
