import { CircleHelp, ExternalLink, History, Home, Info } from "lucide-react";
import SidebarSearch from "./SidebarSearch";
import SidebarItem from "./SidebarItem";
import SidebarSettings from "./SidebarSettings";
import { useAppContext } from "~/providers/AppProvider";

export default function Sidebar() {
  const iconSize = 18;
  const { user } = useAppContext();

  return (
    <div
      className="
            z-50
            flex
            sm:flex-col
            justify-between
            sm:fixed
            sm:top-0
            sm:left-0
            sm:h-screen
            h-auto
            sm:w-auto
            w-full
            border-b
            sm:border-b-0
            sm:border-r
            border-(--color-bg-tertiary)
            pt-2
            sm:py-10
            sm:px-3
            px-4
            bg-(--color-bg)
            text-(--color-fg-secondary)
        "
    >
      <div className="flex gap-2 sm:flex-col">
        <SidebarItem
          space={10}
          to="/"
          name="Home"
          onClick={() => {}}
          modal={<></>}
        >
          <Home size={iconSize} />
        </SidebarItem>
        <SidebarSearch size={iconSize} />
        {user && (
          <SidebarItem
            space={10}
            to="/missing-metadata"
            name="Missing metadata"
            onClick={() => {}}
            modal={<></>}
          >
            <CircleHelp size={iconSize} />
          </SidebarItem>
        )}
        <SidebarItem
          space={10}
          to="/rewind"
          name="Rewind"
          onClick={() => {}}
          modal={<></>}
        >
          <History size={iconSize} />
        </SidebarItem>
      </div>
      <div className="flex gap-2 sm:flex-col">
        <SidebarItem
          icon
          keyHint={<ExternalLink size={14} />}
          space={22}
          externalLink
          to="https://github.com/bl4zee1g/Kebab"
          name="About"
          onClick={() => {}}
          modal={<></>}
        >
          <Info size={iconSize} className="relative" />
        </SidebarItem>
        <SidebarSettings size={iconSize} />
      </div>
    </div>
  );
}
