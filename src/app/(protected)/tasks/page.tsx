import { TasksView } from "@/features/tasks/components/TasksView";
import { getTasksPageData } from "@/features/tasks/server/tasks-page";
import { getRiskItemsPageData } from "@/features/risk-items/server/risk-items-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Tasks & Risk Items",
  description: "Review and manage meeting action items and risk items assigned to you.",
});

export default async function TasksPage() {
  const [{ userTasks }, { userRiskItems }] = await Promise.all([
    getTasksPageData(),
    getRiskItemsPageData(),
  ]);

  return <TasksView userTasks={userTasks} userRiskItems={userRiskItems} />;
}
