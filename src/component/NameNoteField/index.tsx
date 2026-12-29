import { useEffect, useRef } from "react";
import { Form, Input } from "antd";
import { useTranslation } from "@/hook";
import { Wrapper } from "./style";

const { TextArea } = Input;

type IProps = {
  namePlaceholder: string;
  isAutoFocus?: boolean;
  // for a narrow panel: the name is a normal input, the note is on the next row
  isStacked?: boolean;
};

// put it inside a <Form>. It fills the fields "name" and "note"
const NameNoteField = (props: IProps) => {
  const { translate } = useTranslation();
  const { namePlaceholder, isAutoFocus = true, isStacked = false } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAutoFocus) {
      return;
    }
    setTimeout(() => {
      inputRef?.current?.focus();
    }, 100);
  }, []);

  return (
    <Wrapper $isStacked={isStacked}>
      <Form.Item
        label={`${translate("name")}:`}
        name="name"
        // a pasted name can have line breaks, but a name is one line of text
        normalize={(value: string) => value?.replace(/[\r\n]+/g, " ")}
        rules={[
          {
            required: true,
            message: translate("form.requiredField"),
          },
        ]}
      >
        {isStacked ? (
          <Input
            placeholder={namePlaceholder}
            className="custom-input"
            size="large"
            // @ts-ignore
            ref={inputRef}
          />
        ) : (
          <TextArea
            placeholder={namePlaceholder}
            onPressEnter={(event) => event.preventDefault()}
            className="custom-input"
            size="large"
            // @ts-ignore
            ref={inputRef}
          />
        )}
      </Form.Item>

      <Form.Item label={`${translate("describe")}:`} name="note">
        <TextArea
          placeholder={translate("enterDescribe")}
          className="custom-input"
          size="large"
        />
      </Form.Item>
    </Wrapper>
  );
};

export default NameNoteField;
