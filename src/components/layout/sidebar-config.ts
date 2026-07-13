import {
  Activity,
  BookOpen,
  FolderKanban,
  CheckSquare,
  Cloud,
  Folder,
  ClipboardCheck,
  GraduationCap,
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
    title: "Feeds",
    href: ROUTES.FEEDS,
    icon: Activity,
  },
  {
    title: "Projects",
    href: ROUTES.PROJECTS,
    icon: FolderKanban,
  },
  {
    title: "Work Items",
    href: ROUTES.TASKS,
    icon: CheckSquare,
  },
  {
    title: "Notebook",
    href: ROUTES.NOTEBOOK,
    icon: BookOpen,
  },
  {
    title: "Self Evaluation",
    href: ROUTES.EVALUATION,
    icon: ClipboardCheck,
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
  {
    title: "Development Plan",
    href: ROUTES.DEVELOPMENT_PLAN,
    icon: GraduationCap,
  },
]
