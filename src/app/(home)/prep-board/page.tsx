import { PrepBoardClient } from "@/components/prep-board/PrepBoardClient";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getPrepBoardData } from "@/lib/prep-board/prep-board-data";
import Link from "next/link";

type PrepBoardPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function singleParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PrepBoardPage({ searchParams }: PrepBoardPageProps) {
  const params = await searchParams;
  const data = await getPrepBoardData(singleParam(params.date));

  if (data.status !== "authenticated") {
    return (
      <section className="mx-auto w-full max-w-8xl px-4 py-5 md:px-8 md:py-8">
        <Empty>
          <EmptyTitle>
            {data.status === "disabled"
              ? "Prep board is disabled until orders or subscriptions are enabled"
              : data.status === "unauthenticated"
                ? "Sign in to view the prep board"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-8xl flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Prep Board</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">Kitchen queue</h1>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          href="/orders/new"
        >
          New order
        </Link>
      </header>
      <PrepBoardClient date={data.date} rows={data.rows} slots={data.slots} timezone={data.timezone} />
    </section>
  );
}
