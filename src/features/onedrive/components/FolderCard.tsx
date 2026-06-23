import * as React from "react"
import { ArrowRight, Edit3, Folder, MoreVertical, Trash2 } from "lucide-react"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui"

interface FolderCardProps {
  id?: string
  name: string
  itemCount: number
  updatedAt: string
  onClick?: () => void
  onRename?: (id: string, currentName: string) => void
  onDelete?: (id: string) => void
}

export function FolderCard({
  id,
  name,
  itemCount,
  updatedAt,
  onClick,
  onRename,
  onDelete,
}: FolderCardProps) {
  return (
    <Card
      className="group cursor-pointer border-none p-5 shadow-sm ring-1 ring-border/50 transition-all hover:ring-primary/30 hover:shadow-md"
      onClick={onClick}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm transition-transform group-hover:scale-110">
            <Folder className="h-6 w-6 fill-primary/20" />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-muted"
                onClick={(event) => event.stopPropagation()}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                className="cursor-pointer gap-2"
                onClick={(event) => {
                  event.stopPropagation()
                  if (id) onRename?.(id, name)
                }}
              >
                <Edit3 className="h-4 w-4" />
                <span>Rename</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
                onClick={(event) => {
                  event.stopPropagation()
                  if (id) onDelete?.(id)
                }}
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-col gap-1">
          <h3 className="font-bold tracking-tight">{name}</h3>
          <p className="text-xs text-muted-foreground">
            {itemCount} items - {updatedAt}
          </p>
        </div>

        <div className="flex translate-x-[-10px] items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100">
          <span>View Folder</span>
          <ArrowRight className="h-3 w-3" />
        </div>
      </div>
    </Card>
  )
}
