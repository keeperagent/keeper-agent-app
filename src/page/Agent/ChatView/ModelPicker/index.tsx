import { useState } from "react";
import { Popover } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { useTranslation } from "@/hook";
import { IPreference, LLMProvider } from "@/electron/type";
import { LLM_PROVIDERS, isProviderConfigured } from "@/config/llmProviders";
import OptionItem from "../ContextBar/OptionItem";
import { OptionListWrapper } from "../ContextBar/style";
import { PickerButton } from "../AgentPicker/style";

type IProps = {
  currentProvider: LLMProvider;
  preference: IPreference | null;
  getModelName: (provider: LLMProvider) => string;
  onSelectProvider: (provider: LLMProvider) => void;
};

const isCliProvider = (
  provider: LLMProvider,
  preference: IPreference | null,
): boolean => {
  if (provider === LLMProvider.CLAUDE) {
    return Boolean(preference?.useClaudeCLI);
  }
  return provider === LLMProvider.OPENAI && Boolean(preference?.useCodexCLI);
};

const ModelPicker = (props: IProps) => {
  const { currentProvider, preference, getModelName, onSelectProvider } = props;
  const { translate } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  const currentIcon = LLM_PROVIDERS.find(
    (provider) => provider.key === currentProvider,
  )?.icon;

  const onSelect = (provider: LLMProvider) => {
    setIsOpen(false);
    onSelectProvider(provider);
  };

  const content = (
    <OptionListWrapper $width="26rem">
      {LLM_PROVIDERS.map((provider) => {
        const isConfigured = isProviderConfigured(provider, preference);
        const modelName = getModelName(provider.key);
        const description = isCliProvider(provider.key, preference)
          ? `${modelName} · CLI`
          : modelName;

        return (
          <OptionItem
            key={provider.key}
            name={provider.label}
            description={
              isConfigured ? description : translate("agent.providerNotSetUp")
            }
            logo={provider.icon}
            isActive={provider.key === currentProvider}
            isDisabled={!isConfigured}
            onClick={() => onSelect(provider.key)}
          />
        );
      })}
    </OptionListWrapper>
  );

  return (
    <Popover
      trigger="click"
      placement="topLeft"
      open={isOpen}
      onOpenChange={setIsOpen}
      content={content}
    >
      <PickerButton type="button">
        {currentIcon && <img className="logo" src={currentIcon} alt="" />}
        <span className="name">{getModelName(currentProvider)}</span>
        {isCliProvider(currentProvider, preference) && (
          <span className="note">CLI</span>
        )}
        <DownOutlined className="arrow" />
      </PickerButton>
    </Popover>
  );
};

export default ModelPicker;
