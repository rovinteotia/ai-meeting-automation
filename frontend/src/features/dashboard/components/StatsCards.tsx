import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { AlertTriangle, Calendar, CheckCircle2, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface StatsCardsProps {
  upcomingCount: number;
  actionItemsCount: number;
  riskAnalysisCount: number;
}

type StatCard = {
  title: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
  iconClassName: string;
  cardClassName?: string;
};

export function StatsCards({
  upcomingCount,
  actionItemsCount,
  riskAnalysisCount,
}: StatsCardsProps) {
  const cards: StatCard[] = [
    {
      title: "Upcoming (7 days)",
      value: upcomingCount,
      description: "Meetings scheduled",
      icon: Calendar,
      iconClassName: "text-primary",
    },
    {
      title: "Analyzed Today",
      value: 12,
      description: "+2 from yesterday",
      icon: Sparkles,
      iconClassName: "text-purple-500",
    },
    {
      title: "Risk Analysis",
      value: riskAnalysisCount,
      description: "Identified risks",
      icon: AlertTriangle,
      iconClassName: "text-red-500",
    },
    {
      title: "Action Items",
      value: actionItemsCount,
      description: "Pending review",
      icon: CheckCircle2,
      iconClassName: "text-green-500",
    },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <Card key={card.title} className={card.cardClassName}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <Icon className={`h-4 w-4 ${card.iconClassName}`} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{card.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{card.description}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
