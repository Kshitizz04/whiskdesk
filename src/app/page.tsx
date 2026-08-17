import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Download,
  Filter,
  LockKeyhole,
  MessageCircle,
  Phone,
  RefreshCcw,
  Search,
  Settings,
  Settings2,
  SlidersHorizontal,
  Smartphone,
  Utensils,
} from "lucide-react";

import { MarketingBrand, MarketingNavbar } from "@/components/marketing/MarketingNavbar";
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

const productColumns = [
  { label: "Confirmed", hint: "Upcoming and unscheduled", count: 4, cards: [["Asha Rao", "2 sourdough loaves", "9:00 AM"], ["Neha Mehta", "12 chocolate cupcakes", "10:00 AM"]] },
  { label: "In prep", hint: "Being prepared", count: 2, cards: [["Sanjay Verma", "3 tiffin meals", "7:30 AM"], ["Meera Iyer", "10 paneer puffs", "8:45 AM"]] },
  { label: "Ready", hint: "Ready for handoff", count: 3, cards: [["Rohit Singh", "2 tiffin meals", "7:15 AM"], ["Priya Desai", "Sourdough loaf", "8:00 AM"]] },
  { label: "Out", hint: "On the way", count: 1, cards: [["Farah Khan", "8 brownies", "9:15 AM"]] },
  { label: "Done", hint: "Completed today", count: 8, cards: [["Anil Kumar", "6 cupcakes", "7:00 AM"]] },
];

function ProductPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#f7fbfb] shadow-[0_30px_70px_rgba(16,38,58,0.18)]">
      <div className="flex min-h-14 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm">
        <div className="flex items-center text-sm font-black tracking-[-0.05em] text-[#123257]">
          Whisk<span className="text-teal-600">Desk</span>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-slate-50 p-1 text-[9px] font-bold text-slate-500">
          {["Prep Board", "Orders", "Customers", "Payments"].map((item, index) => (
            <span className={`rounded-full px-2.5 py-1.5 ${index === 0 ? "bg-[#e5f5f4] text-[#123257]" : ""}`} key={item}>{item}</span>
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-slate-500">
          <span className="grid size-8 place-items-center rounded-lg bg-slate-50"><Bell className="size-3.5" /></span>
          <span className="grid size-8 place-items-center rounded-lg bg-slate-50"><Settings className="size-3.5" /></span>
          <span className="grid size-8 place-items-center rounded-full bg-[#123f69] text-[9px] font-black text-white">AK</span>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[9px] font-bold text-slate-500">Prep Board</p>
            <p className="mt-0.5 text-lg font-black tracking-[-0.03em] text-[#123257]">Kitchen queue</p>
          </div>
          <span className="rounded-lg bg-[#123f69] px-3 py-2 text-[9px] font-bold text-white">New order</span>
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2"><p className="text-xs font-extrabold text-[#123257]">Prep Board</p><span className="rounded-full border border-slate-200 px-2 py-0.5 text-[8px] font-bold text-slate-500">Today, 16 May</span></div>
              <p className="mt-1 text-[8px] font-semibold text-slate-500">12 tickets visible · refreshed just now</p>
            </div>
            <div className="flex gap-1.5 text-[8px] font-bold text-slate-600">
              <span className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5"><CalendarDays className="size-3" /> 16 May</span>
              <span className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5"><Filter className="size-3" /> Filters</span>
              <span className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5"><Settings2 className="size-3" /> Board</span>
              <span className="grid place-items-center rounded-md border border-slate-200 px-2"><RefreshCcw className="size-3" /></span>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {["All fulfillment", "All slots", "All payments", "All sources", "Any notes", "Orders + plans"].map((filter) => (
              <span className="truncate rounded-md border border-slate-200 px-2 py-1.5 text-[7px] font-semibold text-slate-500" key={filter}>{filter}</span>
            ))}
          </div>
        </div>

        <div className="mt-2 rounded-lg border border-teal-200 bg-teal-50/70 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><span className="grid size-7 place-items-center rounded-md bg-white text-teal-700"><Utensils className="size-3.5" /></span><div><p className="text-[9px] font-extrabold text-[#123257]">Current prep window</p><p className="text-[7px] font-semibold text-slate-500">Next 60 minutes</p></div></div>
            <span className="rounded-full border border-teal-200 bg-white px-2 py-1 text-[7px] font-bold text-teal-700">6 tickets</span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[["12", "Active tickets"], ["1", "Late"], ["4", "Delivery"], ["₹1,250", "Unpaid"]].map(([value, label]) => (
              <div className="rounded-md border border-slate-200 bg-white p-2" key={label}><p className="text-xs font-black text-[#123257]">{value}</p><p className="mt-0.5 text-[7px] font-semibold text-slate-500">{label}</p></div>
            ))}
          </div>
        </div>

        <div className="mt-2 grid grid-cols-5 gap-2">
          {productColumns.map((column) => (
            <div className="min-w-0 rounded-lg border border-slate-200 bg-white/70 p-2" key={column.label}>
              <div className="flex items-start justify-between gap-1 border-b border-slate-100 pb-2">
                <div className="min-w-0"><p className="text-[9px] font-extrabold text-[#123257]">{column.label}</p><p className="mt-0.5 truncate text-[6px] font-semibold text-slate-400">{column.hint}</p></div>
                <span className="rounded bg-slate-100 px-1.5 text-[7px] font-bold text-slate-600">{column.count}</span>
              </div>
              <div className="mt-2 grid gap-1.5">
                {column.cards.map(([name, item, time]) => (
                  <div className="rounded-md border border-slate-200 bg-white p-2 shadow-sm" key={name}>
                    <p className="truncate text-[8px] font-extrabold text-[#123257]">{name}</p>
                    <p className="mt-1 truncate text-[7px] font-semibold text-slate-500">{item}</p>
                    <div className="mt-2 flex items-center justify-between text-[6px] font-bold text-slate-400"><span>{time}</span><span className="rounded bg-teal-50 px-1 py-0.5 text-teal-700">{column.label}</span></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="overflow-hidden bg-[#fbfdfd] text-[#123257]">
      <section className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_70%_28%,rgba(205,242,239,0.52),transparent_31%),radial-gradient(circle_at_11%_9%,rgba(240,248,247,0.9),transparent_30%)]">
        <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-24 sm:px-6 md:px-8">
          <MarketingNavbar />
          <div className="grid items-center gap-14 pb-7 pt-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:pt-28">
            <div className="max-w-xl">
              <p className="mb-4 text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">
                Built for independent food businesses
              </p>
              <h1 className="text-4xl font-black leading-[1.14] tracking-[-0.045em] text-[#123257] sm:text-5xl lg:text-[3.6rem]">
                Run every kitchen order from one calm, clear desk.
              </h1>
              <p className="mt-5 max-w-md text-base font-medium leading-7 text-[#526c80] sm:text-lg">
                Turn WhatsApp messages and phone calls into an organised prep plan.Then keep customers and payments moving without the daily scramble.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  className="inline-flex min-h-12 items-center gap-2 rounded-md bg-[#123f69] px-5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(18,63,105,0.2)] transition hover:bg-[#0d3152]"
                  href="/signup"
                >
                  Set up my kitchen <ArrowRight className="size-4" />
                </Link>
                <Link
                  className="inline-flex min-h-12 items-center rounded-md border border-[#c8dbe2] bg-white px-5 text-sm font-extrabold text-[#123257] transition hover:border-teal-600"
                  href="/login"
                >
                  Sign in
                </Link>
              </div>
              <div className="mt-14 grid grid-cols-3 gap-3 sm:max-w-lg sm:gap-5">
                {[
                  [Smartphone, "Mobile-first PWA", "Works on any phone"],
                  [MessageCircle, "WhatsApp-ready", "Share updates in a tap"],
                  [LockKeyhole, "Your data is yours", "Secure and private"],
                ].map(([Icon, title, body]) => {
                  const FeatureIcon = Icon as typeof Smartphone;
                  return (
                    <div
                      className="border-r border-[#dcebed] pr-3 text-left last:border-0 sm:pr-5"
                      key={title as string}
                    >
                      <FeatureIcon className="size-5 text-teal-600" />
                      <p className="mt-2 text-[11px] font-extrabold text-[#123257] sm:text-xs">
                        {title as string}
                      </p>
                      <p className="mt-1 hidden text-[10px] font-semibold leading-4 text-slate-500 sm:block">
                        {body as string}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="relative mx-auto hidden w-full max-w-3xl lg:block lg:mx-0">
              <ProductPreview />
            </div>
          </div>
        </div>
      </section>
      <section
        className="scroll-mt-24 border-y border-[#e4eeee] bg-white"
        id="how-it-works"
      >
        <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">
              How it works
            </p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-[#123257]">
              A calmer day starts with one clear desk.
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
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
                className="rounded-2xl border border-[#dcebed] bg-[#fbfdfd] p-7 transition hover:-translate-y-1 hover:border-teal-200 hover:shadow-[0_14px_34px_rgba(16,38,58,0.07)]"
                key={number}
              >
                <span className="text-sm font-black text-teal-700">
                  {number}
                </span>
                <h3 className="mt-8 text-xl font-extrabold text-[#123257]">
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
        className="mx-auto grid w-full max-w-7xl scroll-mt-24 items-center gap-12 px-4 py-20 sm:px-6 md:px-8 lg:grid-cols-[0.72fr_1.28fr] lg:py-28"
        id="proof"
      >
        <div className="max-w-md">
          <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
            <ClipboardList className="size-6" />
          </div>
          <p className="mt-7 text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">Daily prep</p>
          <h2 className="mt-3 text-3xl font-black tracking-[-0.04em]">Know what to cook next</h2>
          <p className="mt-4 text-sm font-medium leading-6 text-[#526c80]">
            Turn today&apos;s orders into one focused queue, so everyone knows what to prepare, pack, and hand off next.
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
        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 md:px-8 lg:grid-cols-[1.28fr_0.72fr] lg:py-28">
          <OrdersPreview />
          <div className="max-w-md lg:justify-self-end">
            <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
              <Search className="size-6" />
            </div>
            <p className="mt-7 text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">One source of truth</p>
            <h2 className="mt-3 text-3xl font-black tracking-[-0.04em]">Find any order in seconds</h2>
            <p className="mt-4 text-sm font-medium leading-6 text-[#526c80]">
              Search orders, customers, and payments without scrolling through old chats or flipping between notebooks.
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
      <section className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:px-8 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_2.2fr]">
          <div>
            <div className="inline-flex rounded-lg bg-[#e5f5f4] p-3 text-teal-700">
              <MessageCircle className="size-6" />
            </div>
            <p className="mt-7 text-sm font-extrabold uppercase tracking-[0.12em] text-teal-700">Made for your workflow</p>
            <h2 className="mt-3 max-w-xs text-3xl font-black leading-tight tracking-[-0.04em]">Works the way small kitchens already work</h2>
            <p className="mt-4 max-w-xs text-sm font-medium leading-6 text-[#526c80]">
              Bring WhatsApp orders, phone calls, repeat plans, and payment follow-ups into one dependable routine.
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
        <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 md:px-8 lg:py-28">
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
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-5 px-4 py-8 text-xs font-semibold text-slate-500 sm:flex-row sm:px-6 md:px-8">
          <MarketingBrand />
          <div className="flex gap-5">
            <Link href="/login">Sign in</Link>
            <Link href="/signup">Start free</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
