import { getTasksPageData } from "@/features/tasks";
import { TasksView } from "@/features/tasks/components/TasksView";

export default async function TasksPage() {
  const { userTasks } = await getTasksPageData();
  return <TasksView userTasks={userTasks} />;
}
