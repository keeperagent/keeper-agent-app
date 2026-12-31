import { MenuSectionWrapper } from "./style";

interface MenuSectionProps {
  title: string;
}

const MenuSection = ({ title }: MenuSectionProps) => (
  <MenuSectionWrapper className="menu-section">
    <span className="title">{title}</span>
    <div className="line" />
  </MenuSectionWrapper>
);

export default MenuSection;
