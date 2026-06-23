"use client"

import * as React from "react"
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle,
  SheetDescription,
  SheetTrigger,
  Tabs, 
  TabsList,
  TabsTrigger,
} from "@/components/ui"
import { Button } from "@/components/ui/button"
import { Loader2, FileText } from "lucide-react"
import {
  getOneDriveFileContentAction,
  updateOneDriveFileContentAction,
} from "@/features/onedrive/actions/onedrive.action"
import { logErrorTrace } from "@/shared/observability/error-trace"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface FileContentSheetProps {
  itemId: string
  fileName: string
  trigger: React.ReactNode
}

export function FileContentSheet({ itemId, fileName, trigger }: FileContentSheetProps) {
  const router = useRouter()
  const [content, setContent] = React.useState<string | null>(null)
  const [editedContent, setEditedContent] = React.useState<string | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState("preview")

  const handleOpen = async () => {
    if (content || isLoading) return

    setIsLoading(true)
    setError(null)

    try {
      const result = await getOneDriveFileContentAction(itemId, fileName)
      if (result.success) {
        setContent(result.content ?? null)
        setEditedContent(result.content ?? null)
      } else {
        setError(result.error ?? "Failed to load content")
      }
    } catch (err) {
      logErrorTrace("FileContentSheet: fetch failed", err)
      setError("An unexpected error occurred while fetching content.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    if (editedContent === null || editedContent === content || isSaving) return

    setIsSaving(true)
    setError(null)

    try {
      const result = await updateOneDriveFileContentAction(itemId, editedContent, fileName)
      if (result.success) {
        setContent(editedContent)
        setActiveTab("preview")
        toast.success("File saved successfully")
        router.refresh()
      } else {
        const message = result.error ?? "Failed to save content"
        setError(message)
        toast.error(message)
      }
    } catch (err) {
      logErrorTrace("FileContentSheet: save failed", err)
      setError("An unexpected error occurred while saving content.")
      toast.error("An unexpected error occurred while saving content.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => open && handleOpen()}>
      <SheetTrigger asChild>
        {trigger}
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-2xl lg:max-w-3xl flex flex-col p-0 border-l bg-white shadow-2xl">
        <div className="p-6 pb-2">
          <SheetHeader className="flex flex-row items-center justify-between space-y-0 pr-10">
            <div className="flex flex-col gap-1">
              <SheetTitle className="text-xl font-bold flex items-center gap-2 text-slate-900">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-5 w-5" />
                </div>
                <span className="truncate max-w-[300px]">{fileName}</span>
              </SheetTitle>
              <SheetDescription className="sr-only">
                File content preview and editor for {fileName}
              </SheetDescription>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} defaultValue="preview" className="w-auto">
              <TabsList className="h-9 p-1 bg-slate-100/80">
                <TabsTrigger value="preview" className="px-4 text-xs font-semibold">Preview</TabsTrigger>
                <TabsTrigger value="edit" className="px-4 text-xs font-semibold">Edit</TabsTrigger>
              </TabsList>
            </Tabs>
          </SheetHeader>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col px-6 pb-6">
          <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 shadow-inner mt-2">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary opacity-50" />
                <p className="text-sm font-medium text-slate-400">Syncing with OneDrive...</p>
              </div>
            ) : error ? (
              <div className="m-6 rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            ) : (
              <div className="h-full">
                {activeTab === "preview" ? (
                  <div className="p-8 max-w-none">
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h1: ({...props}) => <h1 className="text-3xl font-bold mt-8 mb-4 text-slate-900 border-b pb-2" {...props} />,
                        h2: ({...props}) => <h2 className="text-2xl font-bold mt-8 mb-4 text-slate-900" {...props} />,
                        h3: ({...props}) => <h3 className="text-xl font-bold mt-6 mb-3 text-slate-900" {...props} />,
                        p: ({...props}) => <p className="text-base leading-7 text-slate-700 mb-4" {...props} />,
                        ul: ({...props}) => <ul className="list-disc ml-6 mb-4 space-y-2 text-slate-700" {...props} />,
                        ol: ({...props}) => <ol className="list-decimal ml-6 mb-4 space-y-2 text-slate-700" {...props} />,
                        li: ({...props}) => <li className="pl-1" {...props} />,
                        code: ({inline, ...props}: { inline?: boolean } & React.HTMLAttributes<HTMLElement>) => 
                          inline ? (
                            <code className="bg-slate-200 px-1.5 py-0.5 rounded text-slate-900 font-mono text-sm" {...props} />
                          ) : (
                            <pre className="bg-slate-900 text-slate-50 p-4 rounded-xl overflow-x-auto my-4 font-mono text-sm" {...props} />
                          ),
                        strong: ({...props}) => <strong className="font-bold text-slate-900" {...props} />,
                        blockquote: ({...props}) => <blockquote className="border-l-4 border-primary/30 pl-4 italic text-slate-600 my-4" {...props} />,
                      }}
                    >
                      {editedContent || "No content available."}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="h-full flex flex-col">
                    <textarea
                      value={editedContent || ""}
                      onChange={(e) => setEditedContent(e.target.value)}
                      className="flex-1 w-full p-6 bg-transparent outline-none resize-none font-mono text-sm leading-relaxed text-slate-700 min-h-[400px]"
                      placeholder="Start typing your markdown here..."
                    />
                    {editedContent !== content && (
                      <div className="p-4 bg-white border-t border-slate-100 flex justify-end gap-3">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => setEditedContent(content)}
                          className="text-slate-500"
                          disabled={isSaving}
                        >
                          Reset
                        </Button>
                        <Button
                          size="sm"
                          className="shadow-md shadow-primary/20"
                          onClick={handleSave}
                          disabled={isSaving}
                        >
                          {isSaving ? "Saving..." : "Save Changes"}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
