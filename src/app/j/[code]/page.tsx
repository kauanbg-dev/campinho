import { Suspense } from "react";
import { GroupLive } from "@/components/group-live";

function Loading() {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-4 px-5 py-10">
      <p className="text-[15px] font-semibold tracking-tight text-white">Campinho</p>
      <div className="h-8 w-2/3 animate-pulse bg-muted" />
      <div className="h-24 animate-pulse bg-muted" />
    </div>
  );
}

async function GroupGate({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <GroupLive code={code} />;
}

export default function Page({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <GroupGate params={params} />
    </Suspense>
  );
}
