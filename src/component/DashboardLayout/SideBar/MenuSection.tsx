import { MenuSectionWrapper } from "./style";

interface MenuSectionProps {
  title: string;
  isSidebarOpen: boolean;
}

const MenuSection = ({ title, isSidebarOpen }: MenuSectionProps) => (
  <MenuSectionWrapper className={isSidebarOpen ? "" : "collapsed"}>
    {isSidebarOpen ? title : <div className="line" />}
  </MenuSectionWrapper>
);

export default MenuSection;
