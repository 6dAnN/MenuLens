import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";

async function AuthedHome() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <AppShell email={user.email || ""} />;
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AuthedHome />
    </Suspense>
  );
}

