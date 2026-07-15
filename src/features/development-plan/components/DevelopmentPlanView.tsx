"use client";

import { useState } from "react";
import { GraduationCap, ExternalLink, PlusCircle, CheckCircle2, Loader2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { CourseSuggestion, UserCourse } from "@/types/development-plan";

function getCourseSearchUrl(platform: string, title: string): string {
  const q = encodeURIComponent(title);
  const p = platform.toLowerCase();
  
  if (p.includes("udemy")) return `https://www.udemy.com/courses/search/?q=${q}`;
  if (p.includes("coursera")) return `https://www.coursera.org/search?query=${q}`;
  if (p.includes("pluralsight")) return `https://www.pluralsight.com/search?q=${q}`;
  if (p.includes("edx")) return `https://www.edx.org/search?q=${q}`;
  if (p.includes("linkedin") || p.includes("learning")) return `https://www.linkedin.com/learning/search?keywords=${q}`;
  
  return `https://www.google.com/search?q=${encodeURIComponent(platform + " course " + title)}`;
}

interface DevelopmentPlanViewProps {
  strengths: string[];
  weaknesses: string[];
  skills?: string[];
  initialSavedCourses: UserCourse[];
}

export function DevelopmentPlanView({ strengths, weaknesses, skills = [], initialSavedCourses }: DevelopmentPlanViewProps) {
  const [suggestedCourses, setSuggestedCourses] = useState<CourseSuggestion[]>([]);
  const [savedCourses, setSavedCourses] = useState<UserCourse[]>(initialSavedCourses);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [savingCourseLink, setSavingCourseLink] = useState<string | null>(null);

  const hasEvalData = strengths.length > 0 || weaknesses.length > 0;

  const handleSuggestCourses = async () => {
    setIsSuggesting(true);
    try {
      const res = await fetch("/api/courses/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strengths, weaknesses, skills }),
      });
      const data = await res.json();
      if (data.courses) {
        setSuggestedCourses(data.courses);
      }
    } catch (err) {
      console.error("Failed to suggest courses:", err);
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleSaveCourse = async (course: CourseSuggestion) => {
    setSavingCourseLink(course.link);
    try {
      const res = await fetch("/api/courses/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(course),
      });
      const data = await res.json();
      if (data.course) {
        setSavedCourses((prev) => [data.course, ...prev]);
      }
    } catch (err) {
      console.error("Failed to save course:", err);
    } finally {
      setSavingCourseLink(null);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Development Plan</h1>
        <p className="text-muted-foreground">
          Upskill with personalized course recommendations based on your self-evaluations.
        </p>
      </div>

      {!hasEvalData ? (
        <Card className="bg-muted/50">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <GraduationCap className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Evaluation Data Found</h3>
            <p className="text-muted-foreground mb-6 max-w-md">
              Complete a self-evaluation chat first to discover your strengths and weaknesses. We will use those insights to recommend the best courses for you.
            </p>
            <Button asChild>
              <a href="/evaluation">Start Self Evaluation</a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Your Profile</CardTitle>
              <CardDescription>Based on your latest self-evaluation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider mb-2">Strengths</h4>
                <div className="flex flex-wrap gap-2">
                  {strengths.map((s, i) => (
                    <Badge key={i} variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
              
              {skills && skills.length > 0 && (
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider mb-2">Top Skills</h4>
                  <div className="flex flex-wrap gap-2">
                    {skills.map((skill, i) => (
                      <Badge key={i} variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider mb-2">Areas for Improvement</h4>
                <div className="flex flex-wrap gap-2">
                  {weaknesses.map((w, i) => (
                    <Badge key={i} variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                      {w}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button 
                onClick={handleSuggestCourses} 
                disabled={isSuggesting} 
                className="w-full"
              >
                {isSuggesting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Finding best courses...
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4 mr-2" />
                    Generate Course Suggestions
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>My Saved Courses</CardTitle>
              <CardDescription>Courses you are currently learning</CardDescription>
            </CardHeader>
            <CardContent>
              {savedCourses.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No courses saved yet.</p>
              ) : (
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 thin-scrollbar">
                  {savedCourses.map((c) => (
                    <div key={c.id} className="p-4 border rounded-lg hover:border-primary/50 transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-semibold line-clamp-1">{c.title}</h4>
                        <Badge variant="outline">{c.platform}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{c.description}</p>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" className="w-full text-white" asChild>
                          <a href={getCourseSearchUrl(c.platform, c.title)} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4 mr-2" /> Go to Course
                          </a>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {suggestedCourses.length > 0 && (
        <div className="space-y-6 pt-6 border-t">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Recommended for You</h2>
            <p className="text-muted-foreground">Handpicked courses to help you grow based on your profile.</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {suggestedCourses.map((course, idx) => {
              const isSaved = savedCourses.some((c) => c.link === course.link);
              const isSavingThis = savingCourseLink === course.link;

              return (
                <Card key={idx} className="flex flex-col">
                  <CardHeader>
                    <div className="flex justify-between items-start gap-4 mb-2">
                      <Badge className="bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                        {course.platform}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-2 text-lg">{course.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <p className="text-sm text-muted-foreground line-clamp-4">
                      {course.description}
                    </p>
                  </CardContent>
                  <CardFooter className="flex gap-2">
                    <Button variant="outline" className="flex-1" asChild>
                      <a href={getCourseSearchUrl(course.platform, course.title)} target="_blank" rel="noopener noreferrer" title={course.title}>
                        <ExternalLink className="w-4 h-4 mr-2" /> View
                      </a>
                    </Button>
                    <Button 
                      variant={isSaved ? "secondary" : "default"} 
                      className={isSaved ? "flex-1 text-white" : "flex-1"}
                      onClick={() => !isSaved && handleSaveCourse(course)}
                      disabled={isSaved || isSavingThis}
                    >
                      {isSavingThis ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isSaved ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 mr-2" /> Saved
                        </>
                      ) : (
                        <>
                          <PlusCircle className="w-4 h-4 mr-2" /> Save
                        </>
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
