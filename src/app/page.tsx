import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";

async function AuthedHome() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return <AppShell email={user?.email || null} />;
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AuthedHome />
    </Suspense>
  );
}

