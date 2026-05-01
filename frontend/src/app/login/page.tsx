"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LayoutDashboard, Sparkles } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { MicrosoftLogo } from "@/components/auth/MicrosoftLogo";

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  const handleSignIn = async () => {
    setIsLoading(true);
    try {
      await signIn("azure-ad", { callbackUrl });
    } catch (error) {
      console.error("Sign in error:", error);
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-slate-50">
      {/* Soft Background Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-100/50 blur-[120px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-100/50 blur-[120px]" />
      
      {/* Subtle Grid Pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px]" />

      <main className="relative z-10 w-full max-w-md px-6 animate-in fade-in zoom-in duration-700">
        <Card className="border-white/50 bg-white/70 backdrop-blur-xl shadow-2xl shadow-blue-500/5">
          <CardHeader className="text-center pt-10 pb-8 space-y-4">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 mb-2">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <div className="space-y-2">
              <CardTitle className="text-3xl font-bold tracking-tight text-slate-900">
                Meeting AI
              </CardTitle>
              <CardDescription className="text-slate-500 text-base font-medium">
                Automated Insights for your Microsoft Teams
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="pb-10 space-y-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-400 font-semibold tracking-wider">Secure Access</span>
              </div>
            </div>

            <Button 
              size="lg" 
              loading={isLoading}
              className="w-full h-14 text-base font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] bg-slate-900 text-white hover:bg-slate-800 shadow-xl shadow-slate-900/10 group disabled:opacity-80"
              onClick={handleSignIn}
            >
              {!isLoading && <MicrosoftLogo className="mr-3 h-5 w-5" />}
              {isLoading ? "Connecting to Microsoft..." : "Sign in with Microsoft"}
            </Button>

            <p className="text-center text-xs text-slate-400">
              By signing in, you agree to our Terms of Service and Privacy Policy.
            </p>
          </CardContent>
        </Card>

        {/* Footer info */}
        <div className="mt-8 text-center animate-in fade-in slide-in-from-top-2 duration-1000 delay-500">
          <p className="text-slate-400 text-sm font-medium">
            Powerful. Intelligent. Automated.
          </p>
        </div>
      </main>
    </div>
  );
}
