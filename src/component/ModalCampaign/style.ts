import styled from "styled-components";

const FieldRow = styled.div<{ $totalColumn: number }>`
  display: grid;
  grid-template-columns: repeat(
    ${({ $totalColumn }) => $totalColumn},
    minmax(0, 1fr)
  );
  gap: 0 1.6rem;
`;

const OptionRow = styled.div`
  display: flex;
  gap: 1.6rem;
  margin-bottom: 1.5rem;
`;

export { FieldRow, OptionRow };
