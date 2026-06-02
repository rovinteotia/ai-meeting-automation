import { TasksView } from "@/features/tasks/components/TasksView";
import { getTasksPageData } from "@/features/tasks/server/tasks-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Tasks",
  description: "Review and manage meeting action items assigned to you.",
});

export default async function TasksPage() {
  const { userTasks } = await getTasksPageData();
  return <TasksView userTasks={userTasks} />;
}
