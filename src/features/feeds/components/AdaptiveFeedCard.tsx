import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { BlogFeed } from "../types";

interface AdaptiveFeedCardProps {
  blog: BlogFeed;
}

export function AdaptiveFeedCard({ blog }: AdaptiveFeedCardProps) {
  // Use a high-quality fallback image if none provided
  const imageUrl = blog.image_url || "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=100&w=1600&auto=format&fit=crop";

  return (
    <Card className="rounded-md border-border shadow-md overflow-hidden bg-card text-card-foreground flex flex-col h-full">
      {/* Hero Image */}
      <div className="h-48 w-full relative bg-muted">
        <Image 
          src={imageUrl} 
          alt={blog.title}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          unoptimized={imageUrl.toLowerCase().includes('.gif')}
          className="object-cover"
        />
      </div>
      
      <CardContent className="p-5 space-y-4 flex-1 flex flex-col">
        {/* Category / Type */}
        <div className="text-[11px] font-bold tracking-wider text-brand-green uppercase">
          TECH ENGINEERING INSIGHT
        </div>
        
        {/* Title */}
        <h3 className="font-semibold text-lg leading-tight">
          {blog.title}
        </h3>
        
        {/* Company & Skills */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground font-medium">{blog.company}</span>
          {blog.skills && blog.skills.map((skill, i) => (
            <Badge 
              key={i} 
              variant="secondary" 
              className="font-normal text-xs bg-sidebar-primary/10 text-sidebar-primary hover:bg-sidebar-primary/20"
            >
              {skill}
            </Badge>
          ))}
        </div>
        
        {/* Reviewer / Target Audience */}
        {blog.reviewer && (
          <div className="text-sm font-semibold text-primary">
            Useful For: {blog.reviewer}
          </div>
        )}
        
        {/* Summary */}
        <div className="space-y-1 mt-auto pt-4">
          <h4 className="text-xs font-bold uppercase tracking-wide">SUMMARY</h4>
          <p className="text-sm text-muted-foreground line-clamp-3">
            {blog.summary}
          </p>
        </div>
      </CardContent>
      
      <CardFooter className="p-5 pt-0">
        <Button 
          variant="secondary" 
          className="group w-full flex items-center justify-center gap-2 hover:bg-brand-green text-white transition-all font-medium"
          onClick={() => window.open(blog.url, '_blank')}
        >
          <span className="transition-colors">Open Article</span>
          <svg className="transition-colors" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
        </Button>
      </CardFooter>
    </Card>
  );
}
