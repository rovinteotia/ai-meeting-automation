"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LayoutDashboard } from "lucide-react";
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
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#0a0a0a]">
      {/* Dynamic Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-purple-600/20 blur-[120px] animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/20 blur-[120px] animate-pulse delay-700" />
      
      {/* Decorative Elements */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 brightness-100 contrast-150 pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />

      <main className="relative z-10 w-full max-w-md px-6 animate-in fade-in zoom-in duration-700">
        <Card className="border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
          
          <CardHeader className="text-center pt-10 pb-8 space-y-4">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center shadow-lg shadow-purple-500/20 mb-2">
              <LayoutDashboard className="w-8 h-8 text-white" />
            </div>
            <div className="space-y-2">
              <CardTitle className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
                Welcome Back
              </CardTitle>
              <CardDescription className="text-zinc-400 text-base">
                AI Meeting Automation Dashboard
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="pb-10 space-y-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-transparent px-2 text-zinc-500">Secure Authentication</span>
              </div>
            </div>

            <Button 
              size="lg" 
              loading={isLoading}
              className="w-full h-14 text-base font-semibold transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] bg-white text-black hover:bg-zinc-200 shadow-xl shadow-white/5 group disabled:opacity-80"
              onClick={handleSignIn}
            >
              {!isLoading && <MicrosoftLogo className="mr-3 h-5 w-5" />}
              {isLoading ? "Connecting to Microsoft..." : "Sign in with Microsoft"}
            </Button>

            <p className="text-center text-xs text-zinc-500">
              By signing in, you agree to our Terms of Service and Privacy Policy.
            </p>
          </CardContent>
        </Card>

        {/* Footer info */}
        <div className="mt-8 text-center animate-in fade-in slide-in-from-top-2 duration-1000 delay-500">
          <p className="text-zinc-500 text-sm">
            Powerful. Intelligent. Automated.
          </p>
        </div>
      </main>
    </div>
  );
}
