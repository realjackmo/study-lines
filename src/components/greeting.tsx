"use client";

/** "Good evening, Jack" in the reader's own time zone (the server runs in UTC). */
export function Greeting({ name }: { name: string }) {
   
  const h = new Date().getHours();
  const hello = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return (
    <h1 suppressHydrationWarning>
      {hello}, {name}
    </h1>
  )
}
