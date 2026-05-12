import { 
  Calendar, 
  FolderKanban,
  LayoutDashboard, 
  CheckSquare,
  Cloud,
  Folder,
} from "lucide-react"
import { ROUTES } from "@/config/constants"
import React from "react"

export interface NavSubItem {
  title: string
  href: string
  icon: React.ElementType
}

export interface NavItem {
  title: string
  href: string
  icon: React.ElementType
  items?: NavSubItem[]
  showArrow?: boolean
}

export const sidebarItems: NavItem[] = [
  {
    title: "Dashboard",
    href: ROUTES.DASHBOARD,
    icon: LayoutDashboard,
  },
  {
    title: "Calendar",
    href: ROUTES.CALENDAR,
    icon: Calendar,
  },
  {
    title: "Projects",
    href: ROUTES.PROJECTS,
    icon: FolderKanban,
  },
  {
    title: "Tasks",
    href: ROUTES.TASKS,
    icon: CheckSquare,
  },
  {
    title: "OneDrive",
    href: `${ROUTES.ONEDRIVE}/folder`,
    icon: Cloud,
    showArrow: false, // User requested to hide the arrow
    items: [
      {
        title: "My Workspace",
        href: `${ROUTES.ONEDRIVE}/folder`,
        icon: Folder,
      },
    ],
  },
];
