import { useTranslation } from "@/hook";
import { LOCALE } from "@/language";
import { Wrapper } from "./style";

const PipelineInstruction = () => {
  const { locale } = useTranslation();

  const enContent = () => (
    <Wrapper>
      <div className="item">
        A Pipeline chains multiple Workflow or Agent steps together, running
        them one after another in a single sequence.
      </div>

      <div className="item" style={{ marginTop: "1rem" }}>
        Each step can hand off its active wallets and browser session to the
        next step, skip itself if the previous step failed, or stop the whole
        pipeline on failure — so you control exactly how one step affects the
        next.
      </div>

      <div className="item" style={{ marginTop: "1rem" }}>
        To run a Pipeline automatically on a recurring basis, combine it with
        the feature <span className="highlight-text bold">Schedule</span>
      </div>
    </Wrapper>
  );

  return locale === LOCALE.EN ? enContent() : enContent();
};

export default PipelineInstruction;
