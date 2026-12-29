import { useEffect, useState } from "react";
import { Button, Form, QRCode } from "antd";
import { connect } from "react-redux";
import { RootState } from "@/redux/store";
import { useUpdatePreference, useTranslation } from "@/hook";
import { IPreference } from "@/electron/type";
import { WhatsAppStatus, WhatsAppAction } from "@/electron/chatGateway/types";
import Status from "@/component/Status";
import SettingGroup from "@/page/Setting/SettingGroup";
import SwitchRow from "@/component/SwitchRow";
import { MESSAGE } from "@/electron/constant";
import { Wrapper } from "./style";

type IProps = {
  preference: IPreference | null;
};

const ConnectWhatsApp = (props: IProps) => {
  const { preference } = props;
  const { updatePreference, loading } = useUpdatePreference();
  const { translate } = useTranslation();
  const [form] = Form.useForm();

  const [qrCode, setQrCode] = useState<string | null>(null);
  const [status, setStatus] = useState<WhatsAppStatus>(
    WhatsAppStatus.DISCONNECTED,
  );

  useEffect(() => {
    form.setFieldsValue({
      isWhatsAppOn: preference?.isWhatsAppOn,
    });
  }, [preference, form]);

  useEffect(() => {
    const handleQr = (_event: any, data: { qr: string }) => {
      setQrCode(data.qr);
    };

    const handleStatus = (_event: any, data: { status: WhatsAppStatus }) => {
      setStatus(data.status);
      if (data.status !== WhatsAppStatus.CONNECTING) {
        setQrCode(null);
      }
    };

    const unsubscribeQr = window.electron.on(MESSAGE.WHATSAPP_QR, handleQr);
    const unsubscribeStatus = window.electron.on(
      MESSAGE.WHATSAPP_STATUS,
      handleStatus,
    );

    window.electron.send(MESSAGE.RESTART_WHATSAPP, {
      action: WhatsAppAction.STATUS,
    });

    return () => {
      unsubscribeQr?.();
      unsubscribeStatus?.();
    };
  }, []);

  const onToggle = async (checked: boolean) => {
    await updatePreference({
      id: preference?.id,
      isWhatsAppOn: checked,
    });
    window.electron.send(MESSAGE.RESTART_WHATSAPP);
  };

  const onConnect = () => {
    window.electron.send(MESSAGE.RESTART_WHATSAPP, {
      action: WhatsAppAction.CONNECT,
    });
  };

  const onDisconnect = () => {
    window.electron.send(MESSAGE.RESTART_WHATSAPP, {
      action: WhatsAppAction.DISCONNECT,
    });
    setQrCode(null);
  };

  const statusLabel =
    status === WhatsAppStatus.CONNECTED
      ? translate("connected")
      : status === WhatsAppStatus.CONNECTING
        ? translate("connecting")
        : translate("disconnected");

  return (
    <Wrapper>
      <SettingGroup
        title={translate("setting.whatsApp")}
        description={translate("setting.whatsAppDescription")}
        extra={
          <Status
            content={statusLabel}
            isSuccess={status === WhatsAppStatus.CONNECTED}
          />
        }
      >
        <Form layout="vertical" form={form}>
          <SwitchRow
            name="isWhatsAppOn"
            title={translate("setting.enableWhatsAppAgent")}
            description={translate("setting.enableWhatsAppDescription")}
            onChange={onToggle}
            isDisabled={loading}
          />
        </Form>

        {qrCode && status !== WhatsAppStatus.CONNECTED && (
          <div className="qr-container">
            <QRCode value={qrCode} size={240} />
          </div>
        )}

        <div className="button">
          {status === WhatsAppStatus.CONNECTED && (
            <Button
              danger
              onClick={onDisconnect}
              style={{ marginRight: "var(--margin-right)" }}
            >
              {translate("disconnect")}
            </Button>
          )}

          <Button
            type="primary"
            onClick={onConnect}
            disabled={status === WhatsAppStatus.CONNECTING}
          >
            {status === WhatsAppStatus.CONNECTED
              ? translate("reconnect")
              : translate("connect")}
          </Button>
        </div>
      </SettingGroup>
    </Wrapper>
  );
};

export default connect(
  (state: RootState) => ({
    preference: state?.Preference?.preference,
  }),
  {},
)(ConnectWhatsApp);
