import { TopFailingWrapper } from "./style";

type IProps = {
  label: string;
  title?: string;
  detail?: string;
  emptyText: string;
  onClick: () => void;
};

const TopFailing = (props: IProps) => {
  const { label, title, detail, emptyText, onClick } = props;

  return (
    <div className="card">
      <div className="label">{label}</div>
      {title ? (
        <TopFailingWrapper type="button" title={title} onClick={onClick}>
          <div className="step">{title}</div>
          <div className="detail">{detail}</div>
        </TopFailingWrapper>
      ) : (
        <div className="value empty">{emptyText}</div>
      )}
    </div>
  );
};

export default TopFailing;
