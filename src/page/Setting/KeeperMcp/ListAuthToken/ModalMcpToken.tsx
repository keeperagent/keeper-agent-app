import { Modal, Form, Input } from "antd";
import { useTranslation } from "@/hook";

type IProps = {
  open: boolean;
  loading: boolean;
  form: ReturnType<typeof Form.useForm>[0];
  onOk: () => void;
  onCancel: () => void;
};

const ModalMcpToken = ({ open, loading, form, onOk, onCancel }: IProps) => {
  const { translate } = useTranslation();

  return (
    <Modal
      title={translate("mcp.createToken")}
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={loading}
      okText={translate("add")}
      cancelText={translate("cancel")}
    >
      <Form form={form} layout="vertical" style={{ marginTop: "1.6rem" }}>
        <Form.Item
          label={translate("mcp.tokenName")}
          name="name"
          rules={[{ required: true, message: translate("form.requiredField") }]}
        >
          <Input
            placeholder={translate("mcp.tokenNamePlaceholder")}
            className="custom-input"
            size="large"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export { ModalMcpToken };
