import { Fragment, useState } from "react";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useTranslation } from "@/hook";
import { UploadButton } from "@/component/Button";
import { IResourceGroup } from "@/electron/type";
import SectionCard from "@/component/SectionCard";
import ColumnEditor from "@/component/ColumnEditor";
import { IColumnConfig } from "@/component/ColumnEditor/util";
import ModalImportConfig from "./ModalImportConfig";
import ModalExportConfig from "./ModalExportConfig";

type IConfigFormProps = {
  setConfig: (value: IColumnConfig) => void;
  config: IColumnConfig;
  selectedResourceGroup: IResourceGroup | null;
};

const ConfigForm = (props: IConfigFormProps) => {
  const { setConfig, config, selectedResourceGroup } = props;
  const [isModalImportConfigOpen, setModalImportConfigOpen] = useState(false);
  const [isModalExportConfigOpen, setModalExportConfigOpen] = useState(false);

  const { translate } = useTranslation();

  const onOpenModalImportConfig = (_event: any) => {
    setModalImportConfigOpen(true);
  };

  const onOpenModalExportConfig = () => {
    setModalExportConfigOpen(true);
  };

  const importExportButton = selectedResourceGroup && (
    <Fragment>
      <UploadButton
        text={translate("resource.importColumns")}
        onClick={onOpenModalImportConfig}
        isUploadButton={false}
        style={{ zoom: 0.8 }}
      />

      <UploadButton
        text={translate("resource.exportColumns")}
        onClick={onOpenModalExportConfig}
        isUploadButton={true}
        style={{ zoom: 0.8 }}
      />
    </Fragment>
  );

  return (
    <SectionCard
      title={translate("resource.columns")}
      description={translate("resource.columnsDescription")}
      extra={importExportButton}
    >
      <ColumnEditor config={config} setConfig={setConfig} isWithEncrypt />

      <ModalImportConfig
        isModalOpen={isModalImportConfigOpen}
        setModalOpen={setModalImportConfigOpen}
      />
      <ModalExportConfig
        isModalOpen={isModalExportConfigOpen}
        setModalOpen={setModalExportConfigOpen}
      />
    </SectionCard>
  );
};

export default connect(
  (state: RootState) => ({
    selectedResourceGroup: state?.ResourceGroup?.selectedResourceGroup,
  }),
  {},
)(ConfigForm);
