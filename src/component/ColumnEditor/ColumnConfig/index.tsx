import { ChangeEvent, useEffect, useMemo, useRef } from "react";
import { Input, Badge, Checkbox } from "antd";
import { COLORS } from "@/config/constant";
import { CheckIcon } from "@/component/Icon";
import { useTranslation } from "@/hook";
import { ColumnWrapper } from "./style";
import { IColumnConfig } from "../util";

type IColumnConfigProps = {
  index: number;
  activeCol: string | null;
  setActiveCol: (value: string | null) => void;
  setConfig: (value: IColumnConfig) => void;
  config: IColumnConfig;
  isWithEncrypt: boolean;
  isAutoFocus: boolean;
};

const ColumnConfig = (props: IColumnConfigProps) => {
  const {
    index,
    activeCol,
    setActiveCol,
    setConfig,
    config,
    isWithEncrypt,
    isAutoFocus,
  } = props;
  const elementRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { translate } = useTranslation();

  const variableFieldName = `col${index + 1}Variable`;
  const labelFieldName = `col${index + 1}Label`;
  const isEncryptFieldName = `col${index + 1}IsEncrypt`;

  const isValid = useMemo(() => {
    return config?.[variableFieldName] && config?.[labelFieldName];
  }, [config, variableFieldName, labelFieldName]);

  const colKey = `col${index + 1}`;
  const isActive = useMemo(() => {
    return activeCol === colKey;
  }, [activeCol, colKey]);

  useEffect(() => {
    if (isAutoFocus) {
      setTimeout(() => {
        inputRef?.current?.focus();
      }, 100);
    }
  }, [isAutoFocus]);

  useEffect(() => {
    if (elementRef && isActive) {
      elementRef?.current?.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest", // do not scroll the modal or panel up or down
      });
    }
  }, [isActive]);

  const onClick = () => {
    if (activeCol !== colKey) {
      setActiveCol(colKey);
    }
  };

  const onChangeVariableName = (event: ChangeEvent<HTMLInputElement>) => {
    setConfig({
      ...config,
      [variableFieldName]: event?.target?.value?.toUpperCase(),
    });
  };

  const onChangeLabel = (event: ChangeEvent<HTMLInputElement>) => {
    setConfig({ ...config, [labelFieldName]: event.target.value });
  };

  const onChangeEncrypt = (event: any) => {
    setConfig({ ...config, [isEncryptFieldName]: event?.target?.checked });
  };

  const namePlaceholder = useMemo(() => {
    if (index === 0) {
      return translate("resource.exampleVariableName");
    } else if (index === 1) {
      return translate("resource.exampleVariableName_1");
    } else if (index === 2) {
      return translate("resource.exampleVariableName_2");
    }

    return translate("resource.exampleVariableName_3");
  }, [index]);

  const labelPlaceholder = useMemo(() => {
    if (index === 0) {
      return translate("resource.exampleVariableLabel");
    } else if (index === 1) {
      return translate("resource.exampleVariableLabel_1");
    } else if (index === 2) {
      return translate("resource.exampleVariableLabel_2");
    }

    return translate("resource.exampleVariableLabel_3");
  }, [index]);

  return (
    <ColumnWrapper ref={elementRef} className={isActive ? "active" : ""}>
      <div className="col-label">
        <Badge
          count={`${translate("column")} ${index + 1}`}
          size="small"
          color={COLORS[index % COLORS.length]}
        />
      </div>

      {isValid && (
        <div className="is-valid">
          <CheckIcon color="var(--color-success)" />
        </div>
      )}

      <div className="content">
        <div className="label">{translate("resource.variableName")}:</div>
        <Input
          className="custom-input"
          style={{ marginBottom: "var(--margin-bottom)" }}
          placeholder={namePlaceholder}
          onFocus={onClick}
          onChange={onChangeVariableName}
          value={config?.[variableFieldName] || ""}
          // @ts-ignore
          ref={inputRef}
          onInput={(e) =>
            ((e.target as HTMLInputElement).value = (
              e.target as HTMLInputElement
            )?.value
              .toUpperCase()
              ?.replaceAll(" ", ""))
          }
        />

        <div className="label">{translate("resource.variableLabel")}:</div>
        <Input
          className="custom-input"
          placeholder={labelPlaceholder}
          onFocus={onClick}
          onChange={onChangeLabel}
          value={config?.[labelFieldName] || ""}
        />

        {isWithEncrypt && (
          <Checkbox
            onChange={onChangeEncrypt}
            style={{ marginTop: "1rem" }}
            checked={Boolean(config?.[isEncryptFieldName])}
          >
            {translate("encrypted")}?
          </Checkbox>
        )}
      </div>
    </ColumnWrapper>
  );
};

export default ColumnConfig;
