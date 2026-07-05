"use client";

import { useEffect, useState } from "react";

interface HeaderSearchProps {
  userName?: string | null;
}

export function HeaderSearch({ userName }: HeaderSearchProps) {
  const [greeting, setGreeting] = useState("Good day!");

  useEffect(() => {
    const hour = new Date().getHours();
    let timeGreeting = "Good evening";
    if (hour >= 5 && hour < 12) timeGreeting = "Good morning";
    else if (hour >= 12 && hour < 17) timeGreeting = "Good afternoon";
    
    const timer = setTimeout(() => setGreeting(`${timeGreeting}!`), 0);
    return () => clearTimeout(timer);
  }, []);

  // Use the first name from the session prop, fallback to "Achman" if not available
  const name = userName ? userName.split(" ")[0] : "Achman";

  return (
    <section>
      <h1 className="text-2xl font-semibold mb-6">Hi {name}, {greeting}</h1>
    </section>
  );
}
