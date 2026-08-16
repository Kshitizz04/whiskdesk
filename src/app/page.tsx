import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Download,
  LockKeyhole,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  UsersRound,
} from "lucide-react";

import logoMark from "@/assets/logo-art-zoomed.png";
import { getCurrentUser } from "@/lib/auth/session";

type PrepItem = [name: string, item: string, time: string, status: string];

const prepColumns: {
  title: string;
  count: number;
  tint: string;
  items: PrepItem[];
}[] = [
  {
    title: "To prep",
    count: 8,
    tint: "bg-slate-50",
    items: [
      ["Asha Rao", "2 sourdough loaves", "9:00 AM", "Confirmed"],
      ["Neha Mehta", "12 chocolate cupcakes", "10:00 AM", "Delivery"],
      ["Ritu Shah", "Tiffin meal plan", "8:30 AM", "Paid"],
    ],
  },
  {
    title: "In progress",
    count: 5,
    tint: "bg-amber-50",
    items: [
      ["Sanjay Verma", "Tiffin meals x 3", "7:30 AM", "In progress"],
      ["Meera Iyer", "Paneer puff x 10", "8:45 AM", "In progress"],
      ["Farah Khan", "Brownies x 8", "9:15 AM", "In progress"],
    ],
  },
  {
    title: "Ready",
    count: 6,
    tint: "bg-teal-50",
    items: [
      ["Rohit Singh", "Tiffin meals x 2", "7:15 AM", "Ready"],
      ["Priya Desai", "Sourdough loaf", "8:00 AM", "Ready"],
      ["Anil Kumar", "Cupcakes x 6", "8:30 AM", "Ready"],
    ],
  },
];

const orders = [
  [
    "#10032",
    "Asha Rao",
    "2 sourdough loaves",
    "9:00 AM",
    "Rs. 580",
    "Confirmed",
  ],
  [
    "#10031",
    "Neha Mehta",
    "12 chocolate cupcakes",
    "10:00 AM",
    "Rs. 720",
    "Delivery",
  ],
  ["#10030", "Ritu Shah", "Tiffin meal plan", "8:30 AM", "Rs. 1,800", "Paid"],
  [
    "#10029",
    "Kavita Iyer",
    "6 bread rolls",
    "11:30 AM",
    "Rs. 180",
    "Confirmed",
  ],
];

const customerStories = [
  {
    initials: "AA",
    name: "Asha's Artisan Bakes",
    type: "Home bakery, Pune",
    quote: "I now know every morning exactly what needs to go in the oven.",
    metric: "2 hrs saved daily",
  },
  {
    initials: "AT",
    name: "Annapurna Tiffin",
    type: "Tiffin service, Mumbai",
    quote: "Repeat orders and payment follow-ups finally live in one place.",
    metric: "86 active plans",
  },
  {
    initials: "MK",
    name: "Madhura Kitchen",
    type: "Cloud kitchen, Bengaluru",
    quote: "The Prep Board keeps our whole kitchen in sync at the lunch rush.",
    metric: "4.9/5 kitchen rating",
  },
];

const proofFeatures = [
  {
    Icon: MessageCircle,
    title: "WhatsApp-ready",
    body: "Share order updates, menus, and reminders in a tap.",
    sample: "Hi Asha! Your sourdough loaves are ready for pickup at 9:00 AM.",
  },
  {
    Icon: Phone,
    title: "Phone orders",
    body: "Create orders quickly while on calls.",
    sample: "Farah Khan\nBrownies x 8                 Rs. 640",
  },
  {
    Icon: CalendarDays,
    title: "Subscriptions",
    body: "Manage tiffin plans and repeat orders.",
    sample: "Ritu Shah\nTiffin meal plan\nMon - Fri",
  },
  {
    Icon: CircleDollarSign,
    title: "Payments",
    body: "Track due amounts and payment history.",
    sample: "Today's overview\nRs. 4,680 received\nRs. 1,250 due",
  },
];

function StatusPill({ label }: { label: string }) {
  const tone =
    label === "In progress"
      ? "bg-amber-100 text-amber-700"
      : label === "Ready" || label === "Confirmed" || label === "Delivery"
        ? "bg-teal-100 text-teal-700"
        : "bg-slate-100 text-slate-600";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${tone}`}>
      {label}
    </span>
  );
}

function PrepBoardPreview({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_20px_55px_rgba(16,38,58,0.13)] ${compact ? "text-[10px]" : ""}`}
    >
      <div className="flex min-h-12 items-center justify-between border-b border-slate-100 px-4">
        <div>
          <p className="font-extrabold text-[#123257]">Prep Board</p>
          <p className="mt-0.5 text-[10px] font-semibold text-slate-500">
            Today, 16 May <CalendarDays className="ml-1 inline size-3" />
          </p>
        </div>
        <div className="flex gap-2">
          <button
            aria-label="Filter preview"
            className="rounded-md border border-slate-200 p-1.5 text-slate-500"
          >
            <SlidersHorizontal className="size-3" />
          </button>
          <button
            aria-label="Download preview"
            className="rounded-md border border-slate-200 p-1.5 text-slate-500"
          >
            <Download className="size-3" />
          </button>
        </div>
      </div>
      <div
        className={`grid gap-2 p-2.5 ${compact ? "grid-cols-1" : "grid-cols-3"}`}
      >
        {prepColumns.map((column, index) => (
          <div className="min-w-0" key={column.title}>
            <div
              className={`mb-2 flex items-center justify-between rounded-md px-2 py-1.5 font-bold text-slate-700 ${column.tint}`}
            >
              <span>{column.title}</span>
              <span className="rounded bg-white/75 px-1.5 text-[9px]">
                {column.count}
              </span>
            </div>
            <div className="space-y-1.5">
              {column.items
                .slice(0, compact && index > 0 ? 0 : 3)
                .map(([name, item, time, status]) => (
                  <div
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-2 shadow-[0_2px_6px_rgba(16,38,58,0.04)]"
                    key={name}
                  >
                    <p className="font-extrabold text-slate-800">{name}</p>
                    <p className="mt-1 truncate font-medium text-slate-600">
                      {item}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1 text-[9px] font-semibold text-slate-500">
                      <span>{time}</span>
                      <StatusPill label={status} />
                    </div>
                  </div>
                ))}
            </div>
            {!compact && (
              <p className="px-2 pt-2 text-[10px] font-bold text-teal-600">
                + Add order
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function OrdersPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_16px_40px_rgba(16,38,58,0.1)]">
      <div className="flex items-center gap-5 border-b border-slate-100 px-4 pt-3 text-[10px] font-bold text-slate-500">
        <span className="border-b-2 border-teal-500 pb-3 text-teal-700">
          Orders
        </span>
        <span className="pb-3">Customers</span>
        <span className="pb-3">Payments</span>
      </div>
      <div className="flex items-center gap-2 p-3">
        <div className="flex flex-1 items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-[10px] text-slate-400">
          <Search className="size-3" /> Search by name, item, or phone
        </div>
        <button
          aria-label="Filter orders"
          className="rounded-md border border-slate-200 p-1.5"
        >
          <SlidersHorizontal className="size-3 text-slate-500" />
        </button>
      </div>
      <div className="px-3 pb-3">
        <table className="w-full text-left text-[9px] text-slate-600">
          <thead className="bg-slate-50 text-slate-400">
            <tr>
              {["Order", "Customer", "Items", "When", "Amount", "Status"].map(
                (head) => (
                  <th className="px-1.5 py-2 font-bold" key={head}>
                    {head}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {orders.map(([number, customer, items, when, amount, status]) => (
              <tr className="border-b border-slate-100" key={number}>
                <td className="px-1.5 py-2 font-bold text-slate-700">
                  {number}
                </td>
                <td className="px-1.5 py-2">{customer}</td>
                <td className="max-w-20 truncate px-1.5 py-2">{items}</td>
                <td className="px-1.5 py-2">{when}</td>
                <td className="px-1.5 py-2 font-bold">{amount}</td>
                <td className="px-1.5 py-2">
                  <StatusPill label={status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 flex justify-between text-[9px] font-semibold text-slate-500">
          <span>Showing 1-5 of 32</span>
          <span className="text-teal-600">View all orders -&gt;</span>
        </div>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link
      className="group flex items-center gap-2.5"
      href="/"
      aria-label="WhiskDesk home"
    >
      <span className="flex size-10 items-center justify-center overflow-hidden rounded-lg border border-[#d5e9e9] bg-white shadow-sm">
        <Image
          alt=""
          aria-hidden="true"
          className="size-12 max-w-none object-cover transition group-hover:scale-105"
          height={48}
          src={logoMark}
          width={48}
        />
      </span>
      <span className="text-xl font-black tracking-[-0.065em] text-[#123257]">
        Whisk<span className="text-teal-600">Desk</span>
      </span>
    </Link>
  );
}

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="overflow-hidden bg-[#fbfdfd] text-[#123257]">
      <section className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_70%_28%,rgba(205,242,239,0.52),transparent_31%),radial-gradient(circle_at_11%_9%,rgba(240,248,247,0.9),transparent_30%)]">
        <div className="mx-auto max-w-7xl px-5 pb-20 pt-24 sm:px-8 lg:px-10">
          <header className="fixed inset-x-5 top-3 z-50 flex items-center justify-between gap-5 rounded-xl border border-[#dcebed] bg-white/90 px-3 py-2 shadow-[0_8px_24px_rgba(16,38,58,0.08)] backdrop-blur sm:inset-x-8 lg:left-1/2 lg:w-[calc(100%-5rem)] lg:max-w-7xl lg:-translate-x-1/2">
            <Brand />
            <nav
              className="hidden items-center gap-9 text-sm font-semibold text-slate-700 md:flex"
              aria-label="Landing navigation"
            >
              <a
                className="transition hover:text-teal-700"
                href="#how-it-works"
              >
                How it works
              </a>
              <a className="transition hover:text-teal-700" href="#proof">
                Features
              </a>
              <a className="transition hover:text-teal-700" href="#customers">
                Customers
              </a>
            </nav>
            <Link
              className="rounded-md border border-[#bdd4dd] bg-white px-4 py-2 text-sm font-bold text-[#123257] shadow-sm transition hover:border-teal-600 hover:text-teal-700"
              href="/login"
            >
              Sign in
            </Link>
          </header>
          <div className="grid items-center gap-12 pb-7 pt-16 lg:grid-cols-[0.82fr_1.18fr] lg:pt-24">
            <div className="max-w-xl">
              <p className="mb-4 text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">
                Your kitchen&apos;s frontdesk
              </p>
              <h1 className="text-4xl font-black leading-[1.14] tracking-[-0.045em] text-[#123257] sm:text-5xl lg:text-[3.6rem]">
                One desk for orders, prep, customers, and payments.
              </h1>
              <p className="mt-5 max-w-md text-base font-medium leading-7 text-[#526c80] sm:text-lg">
                Built for home food businesses that run on WhatsApp, calls,
                repeat customers, and daily kitchen deadlines.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  className="inline-flex min-h-12 items-center gap-2 rounded-md bg-[#123f69] px-5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(18,63,105,0.2)] transition hover:bg-[#0d3152]"
                  href="/signup"
                >
                  Start free <ArrowRight className="size-4" />
                </Link>
                <Link
                  className="inline-flex min-h-12 items-center rounded-md border border-[#c8dbe2] bg-white px-5 text-sm font-extrabold text-[#123257] transition hover:border-teal-600"
                  href="/login"
                >
                  Sign in
                </Link>
              </div>
              <div className="mt-16 grid grid-cols-3 gap-4 text-center sm:max-w-md">
                {[
                  [Smartphone, "Mobile-first PWA", "Works on any phone"],
                  [MessageCircle, "WhatsApp-ready", "Share updates in a tap"],
                  [LockKeyhole, "Your data is yours", "Secure and private"],
                ].map(([Icon, title, body]) => {
                  const FeatureIcon = Icon as typeof Smartphone;
                  return (
                    <div
                      className="border-r border-[#dcebed] last:border-0"
                      key={title as string}
                    >
                      <FeatureIcon className="mx-auto size-5 text-teal-600" />
                      <p className="mt-2 text-[10px] font-extrabold text-[#123257]">
                        {title as string}
                      </p>
                      <p className="mt-1 text-[9px] font-semibold text-slate-500">
                        {body as string}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-3xl pb-5 lg:mx-0">
              <div className="rounded-xl border border-slate-200 bg-slate-100/80 p-2 shadow-[0_28px_60px_rgba(16,38,58,0.16)]">
                <div className="mb-2 flex gap-1 px-1.5 pt-0.5">
                  <i className="size-1.5 rounded-full bg-slate-300" />
                  <i className="size-1.5 rounded-full bg-slate-300" />
                  <i className="size-1.5 rounded-full bg-slate-300" />
                </div>
                <div className="grid grid-cols-[105px_1fr] overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <aside className="hidden border-r border-slate-100 px-3 py-4 text-[9px] font-bold text-slate-500 sm:block">
                    <p className="mb-5 text-lg font-black tracking-[-0.07em] text-[#123257]">
                      Whisk<span className="text-teal-600">Desk</span>
                    </p>
                    {[
                      [ClipboardList, "Prep Board"],
                      [ShoppingBag, "Orders"],
                      [UsersRound, "Customers"],
                      [CalendarDays, "Subscriptions"],
                      [CircleDollarSign, "Payments"],
                    ].map(([Icon, label], index) => {
                      const NavIcon = Icon as typeof ClipboardList;
                      return (
                        <div
                          className={`mb-2 flex items-center gap-2 rounded-md px-2 py-2 ${index === 0 ? "bg-[#e7f4f4] text-[#123257]" : ""}`}
                          key={label as string}
                        >
                          <NavIcon className="size-3" />
                          {label as string}
                        </div>
                      );
                    })}
                    <div className="mt-8 border-t border-slate-100 pt-3">
                      Kitchen
                      <br />
                      <span className="text-slate-700">Tiffin Kitchen</span>
                    </div>
                  </aside>
                  <PrepBoardPreview />
                </div>
              </div>
              <div className="absolute -bottom-5 right-1 w-[32%] min-w-42 rounded-[2rem] border-[5px] border-slate-800 bg-white p-1.5 shadow-[0_20px_36px_rgba(16,38,58,0.22)] sm:right-4">
                <div className="mb-1.5 flex items-center justify-between px-1.5 pt-1 text-[7px] font-bold">
                  <Menu className="size-2.5" /> Today, 16 May{" "}
                  <span className="rounded-full bg-[#123f69] p-1 text-white">
                    +
                  </span>
                </div>
                <div className="flex gap-1 border-b border-slate-100 px-1 pb-1 text-[6px] font-bold text-slate-500">
                  <span className="rounded bg-slate-100 px-1 py-0.5">
                    To prep 8
                  </span>
                  <span>In progress 5</span>
                  <span>Ready 6</span>
                </div>
                <PrepBoardPreview compact />
              </div>
            </div>
          </div>
        </div>
      </section>
      <section
        className="scroll-mt-24 border-y border-[#e4eeee] bg-white"
        id="how-it-works"
      >
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">
              How it works
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#123257]">
              A calmer day starts with one clear desk.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              [
                "01",
                "Capture every order",
                "Add WhatsApp, phone, and repeat orders in one place.",
              ],
              [
                "02",
                "Follow the prep queue",
                "See exactly what to cook, pack, and dispatch next.",
              ],
              [
                "03",
                "Close the loop",
                "Keep customer notes, subscriptions, and payments up to date.",
              ],
            ].map(([number, title, body]) => (
              <div
                className="rounded-xl border border-[#dcebed] bg-[#fbfdfd] p-6"
                key={number}
              >
                <span className="text-sm font-black text-teal-700">
                  {number}
                </span>
                <h3 className="mt-7 text-lg font-extrabold text-[#123257]">
                  {title}
                </h3>
                <p className="mt-2 text-sm font-medium leading-6 text-[#526c80]">
                  {body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section
        className="scroll-mt-6 mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.72fr_1.28fr] lg:px-10"
        id="proof"
      >
        <div className="max-w-md">
          <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
            <ClipboardList className="size-6" />
          </div>
          <p className="mt-7 text-2xl font-black tracking-[-0.035em]">
            1. Know what to cook next
          </p>
          <p className="mt-4 text-sm font-medium leading-6 text-[#526c80]">
            The Prep Board shows today&apos;s orders in simple columns, so your
            kitchen stays focused.
          </p>
          <ul className="mt-6 space-y-3">
            {[
              "See all orders at a glance",
              "Drag and move as you prep",
              "Batch similar items together",
              "Never miss a deadline",
            ].map((check) => (
              <li
                className="flex items-center gap-2 text-sm font-semibold text-[#25455f]"
                key={check}
              >
                <CheckCircle2 className="size-4 shrink-0 text-teal-600" />
                {check}
              </li>
            ))}
          </ul>
          <a
            className="mt-7 inline-flex items-center gap-2 text-sm font-extrabold text-teal-700"
            href="#features"
          >
            Learn more about Prep Board <ArrowRight className="size-4" />
          </a>
        </div>
        <PrepBoardPreview />
      </section>
      <section className="scroll-mt-6 bg-[#f5fbfb]" id="features">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.28fr_0.72fr] lg:px-10">
          <OrdersPreview />
          <div className="max-w-md lg:justify-self-end">
            <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
              <Search className="size-6" />
            </div>
            <p className="mt-7 text-2xl font-black tracking-[-0.035em]">
              2. Find any order in seconds
            </p>
            <p className="mt-4 text-sm font-medium leading-6 text-[#526c80]">
              Search across orders, customers, and payments without digging
              through chats or notes.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Search by name, item, or phone",
                "Filter by date, status, or channel",
                "See payment status at a glance",
                "Open any record in one click",
              ].map((check) => (
                <li
                  className="flex items-center gap-2 text-sm font-semibold text-[#25455f]"
                  key={check}
                >
                  <CheckCircle2 className="size-4 shrink-0 text-teal-600" />
                  {check}
                </li>
              ))}
            </ul>
            <a
              className="mt-7 inline-flex items-center gap-2 text-sm font-extrabold text-teal-700"
              href="#customers"
            >
              Meet our customers <ArrowRight className="size-4" />
            </a>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_2.2fr]">
          <div>
            <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
              <MessageCircle className="size-6" />
            </div>
            <p className="mt-7 max-w-xs text-2xl font-black leading-tight tracking-[-0.035em]">
              3. Works the way small kitchens already work
            </p>
            <p className="mt-4 max-w-xs text-sm font-medium leading-6 text-[#526c80]">
              From WhatsApp orders to subscriptions and payments - everything in
              one place.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {proofFeatures.map(({ Icon, body, sample, title }) => (
              <article
                className="rounded-xl border border-[#dcebed] bg-white p-4 shadow-[0_8px_24px_rgba(16,38,58,0.04)]"
                key={title}
              >
                <Icon className="size-6 text-teal-600" />
                <h3 className="mt-4 text-sm font-extrabold text-[#123257]">
                  {title}
                </h3>
                <p className="mt-2 min-h-10 text-[11px] font-medium leading-4 text-[#526c80]">
                  {body}
                </p>
                <div className="mt-4 whitespace-pre-line rounded-lg border border-slate-200 bg-slate-50 p-3 text-[10px] font-semibold leading-4 text-slate-600">
                  {sample}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="scroll-mt-6 bg-[#f5fbfb]" id="customers">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">
              Made for real food businesses
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#123257]">
              Loved by kitchens that run on trust and timing.
            </h2>
            <p className="mt-4 text-base font-medium leading-7 text-[#526c80]">
              From morning bakes to lunch tiffins, WhiskDesk gives every order a
              clear next step.
            </p>
          </div>
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {customerStories.map((story) => (
              <article
                className="rounded-xl border border-[#dcebed] bg-white p-6 shadow-[0_8px_24px_rgba(16,38,58,0.05)]"
                key={story.name}
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-[#e5f5f4] text-sm font-black text-teal-700">
                    {story.initials}
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#123257]">
                      {story.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#6a8191]">
                      {story.type}
                    </p>
                  </div>
                </div>
                <p className="mt-6 text-base font-bold leading-6 text-[#25455f]">
                  &quot;{story.quote}&quot;
                </p>
                <div className="mt-6 border-t border-[#e6eeee] pt-4 text-xs font-extrabold text-teal-700">
                  {story.metric}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <footer className="border-t border-[#e4eeee] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-7 text-xs font-semibold text-slate-500 sm:flex-row sm:px-8 lg:px-10">
          <Brand />
          <div className="flex gap-5">
            <Link href="/login">Sign in</Link>
            <Link href="/signup">Start free</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
