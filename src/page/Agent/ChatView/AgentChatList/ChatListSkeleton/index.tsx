import { ChatListSkeletonWrapper } from "./style";

const SKELETON_ROWS = [
  { nameWidth: "45%", previewWidth: "85%" },
  { nameWidth: "60%", previewWidth: "75%" },
  { nameWidth: "50%", previewWidth: "90%" },
  { nameWidth: "65%", previewWidth: "70%" },
  { nameWidth: "40%", previewWidth: "80%" },
  { nameWidth: "55%", previewWidth: "72%" },
];

const ChatListSkeleton = () => (
  <ChatListSkeletonWrapper>
    {SKELETON_ROWS.map((row, rowIndex) => (
      <div key={rowIndex} className="agent-item">
        <div className="agent-item__body">
          <div className="agent-item__row">
            <span className="agent-item__name">
              <span className="skeleton-bar" style={{ width: row.nameWidth }} />
            </span>

            <span className="agent-item__time">
              <span className="skeleton-bar skeleton-bar--time" />
            </span>
          </div>

          <div className="agent-item__preview">
            <span
              className="skeleton-bar"
              style={{ width: row.previewWidth }}
            />
          </div>
        </div>
      </div>
    ))}
  </ChatListSkeletonWrapper>
);

export default ChatListSkeleton;
