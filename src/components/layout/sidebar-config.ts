import {
  BookOpen,
  Calendar,
  FolderKanban,
  LayoutDashboard,
  CheckSquare,
  AlertTriangle,
  Cloud,
  Folder,
} from "lucide-react"
import { ROUTES } from "@/shared/config/constants"
import React from "react"
import { buildOneDriveFolderHref } from "@/features/onedrive/lib/folders"

interface NavSubItem {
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
    title: "Risk Items",
    href: ROUTES.RISK_ITEMS,
    icon: AlertTriangle,
  },
  {
    title: "Notebook",
    href: ROUTES.NOTEBOOK,
    icon: BookOpen,
  },
  {
    title: "OneDrive",
    href: buildOneDriveFolderHref(),
    icon: Cloud,
    items: [
      {
        title: "My Workspace",
        href: buildOneDriveFolderHref(),
        icon: Folder,
      },
    ],
  },
]
