"use client";

import { useState, useMemo, useEffect } from "react";
import apparelSpecs from "@/config/apparel-specs.json";

type CategoryKey = keyof typeof apparelSpecs.categories;

// 1. 定义类型接口，解决 TypeScript 'never[]' 报错
interface SavedOrder {
  id: string;
  style_name: string;
  category: string;
  start_date: string;
  end_date: string;
  cut_man_days: number;
  sew_man_days: number;
  finish_man_days: number;
  pack_man_days: number;
}

interface CalendarEntry {
  occupy_date: string;
  dept_name: string;
  style_name: string;
}

export default function CapacityPlanner() {
  const [loading, setLoading] = useState(false);

  // 指定泛型类型 <SavedOrder[]> 和 <CalendarEntry[]>
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>([]);
  const [calendarData, setCalendarData] = useState<CalendarEntry[]>([]);

  const [order, setOrder] = useState({
    styleName: "",
    category: "T-Shirt" as CategoryKey,
    totalUnits: 0,
  });

  // 2. 逻辑：计算该订单在各工序需要的“天数”
  const analysis = useMemo(() => {
    const spec = apparelSpecs.categories[order.category];
    if (!spec || order.totalUnits <= 0) return null;

    const limits = spec.process_limits;
    const cutDays = Math.ceil(order.totalUnits / limits.Cut);
    const sewDays = Math.ceil(order.totalUnits / limits.Sew);
    const finishDays = Math.ceil(order.totalUnits / limits.Finish);
    const packDays = Math.ceil(order.totalUnits / limits.Pack);

    const daysRequired = Math.max(cutDays, sewDays, finishDays, packDays);

    return { cutDays, sewDays, finishDays, packDays, daysRequired };
  }, [order.category, order.totalUnits]);

  // 3. 获取数据：刷新订单列表与日历看板
  const fetchData = async () => {
    try {
      const [orderRes, calendarRes] = await Promise.all([
        fetch("/api/schedule"),
        fetch("/api/calendar"),
      ]);

      const ordersData = await orderRes.json();
      const calendarDataRaw = await calendarRes.json();

      setSavedOrders(Array.isArray(ordersData) ? ordersData : []);
      setCalendarData(Array.isArray(calendarDataRaw) ? calendarDataRaw : []);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 4. 提交订单
  const handleSaveOrder = async () => {
    if (!order.styleName || !analysis)
      return alert("Please complete order details");

    setLoading(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...order, analysis }),
      });

      if (res.ok) {
        setOrder({ styleName: "", category: "T-Shirt", totalUnits: 0 });
        await fetchData(); // 关键：保存后立即刷新日历，显示“填坑”效果
      } else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
      }
    } catch (err) {
      alert("Scheduling failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 lg:p-8 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex justify-between items-end border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900">
              SMART FACTORY
            </h1>
            <p className="text-slate-500 font-medium">
              Automated Capacity & Scheduling Engine
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              System Status
            </span>
            <div className="flex items-center gap-2 text-green-600 font-bold text-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              FACTORY LIVE
            </div>
          </div>
        </header>

        <div className="grid grid-cols-12 gap-8">
          {/* 左侧：录入与分析 */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-base font-bold mb-5 flex items-center gap-2">
                <span className="bg-slate-900 text-white w-5 h-5 flex items-center justify-center rounded text-[10px]">
                  01
                </span>
                Order Entry
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Style Name
                  </label>
                  <input
                    type="text"
                    className="w-full border-2 border-slate-100 p-3 rounded-xl mt-1 focus:border-indigo-500 outline-none transition-all text-sm"
                    placeholder="e.g. Summer Polo 2024"
                    value={order.styleName}
                    onChange={(e) =>
                      setOrder({ ...order, styleName: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Category
                    </label>
                    <select
                      className="w-full border-2 border-slate-100 p-3 rounded-xl mt-1 outline-none text-sm bg-white"
                      value={order.category}
                      onChange={(e) =>
                        setOrder({
                          ...order,
                          category: e.target.value as CategoryKey,
                        })
                      }
                    >
                      {Object.keys(apparelSpecs.categories).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Qty (Units)
                    </label>
                    <input
                      type="number"
                      className="w-full border-2 border-slate-100 p-3 rounded-xl mt-1 outline-none text-sm"
                      placeholder="0"
                      value={order.totalUnits || ""}
                      onChange={(e) =>
                        setOrder({
                          ...order,
                          totalUnits: parseInt(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {analysis && (
              <div className="bg-indigo-600 text-white p-6 rounded-2xl shadow-xl shadow-indigo-100">
                <h2 className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-4">
                  Technical Impact (Days)
                </h2>
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[
                    { l: "Cut", v: analysis.cutDays },
                    { l: "Sew", v: analysis.sewDays },
                    { l: "Finish", v: analysis.finishDays },
                    { l: "Pack", v: analysis.packDays },
                  ].map((item) => (
                    <div
                      key={item.l}
                      className="bg-white/10 p-3 rounded-xl border border-white/5"
                    >
                      <p className="text-[9px] opacity-60 uppercase font-bold">
                        {item.l}
                      </p>
                      <p className="text-xl font-black">{item.v}d</p>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleSaveOrder}
                  disabled={loading}
                  className="w-full bg-yellow-400 text-indigo-900 font-black py-4 rounded-xl hover:bg-white transition-all shadow-lg active:scale-95 disabled:opacity-50 uppercase text-xs tracking-widest"
                >
                  {loading ? "CALCULATING VACANCY..." : "Confirm & Schedule"}
                </button>
              </div>
            )}
          </div>

          {/* 右侧：列表 */}
          <div className="col-span-12 lg:col-span-8 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-base font-bold mb-5 flex items-center gap-2">
              <span className="bg-slate-900 text-white w-5 h-5 flex items-center justify-center rounded text-[10px]">
                02
              </span>
              Production Log
            </h2>
            <div className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-black">
                  <tr>
                    <th className="px-5 py-4">Style</th>
                    <th className="px-5 py-4">Timeline</th>
                    <th className="px-5 py-4 text-center">
                      Man-Days [C/S/F/P]
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {savedOrders.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-4 font-bold text-slate-700 text-sm">
                        {item.style_name}
                      </td>
                      <td className="px-5 py-4 text-[11px] font-bold text-slate-500">
                        <span className="text-indigo-600 bg-indigo-50 px-2 py-1 rounded">
                          {item.start_date}
                        </span>
                        <span className="mx-2 text-slate-300">→</span>
                        <span>{item.end_date}</span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-full">
                          {item.cut_man_days} / {item.sew_man_days} /{" "}
                          {item.finish_man_days} / {item.pack_man_days}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 底部：4周可视化 */}
        <section className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-3">
              <span className="bg-indigo-100 text-indigo-600 p-2 rounded-lg">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  ></path>
                </svg>
              </span>
              4-Week Capacity Matrix
            </h2>
            <div className="flex gap-4 text-[10px] font-black uppercase tracking-widest text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-red-500 rounded-sm"></span> Occupied
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-slate-100 rounded-sm"></span>{" "}
                Available
              </div>
            </div>
          </div>

          <div className="overflow-x-auto pb-4 custom-scrollbar">
            <div className="inline-grid grid-cols-[100px_repeat(28,_minmax(30px,_1fr))] gap-2 min-w-[1000px]">
              {/* Timeline Header */}
              <div className=""></div>
              {Array.from({ length: 28 }).map((_, i) => {
                const d = new Date();
                d.setDate(d.getDate() + i);
                return (
                  <div
                    key={i}
                    className="text-[9px] text-slate-400 font-bold text-center border-b border-slate-50 pb-2 flex flex-col uppercase"
                  >
                    <span>
                      {d.toLocaleString("en", { weekday: "short" }).charAt(0)}
                    </span>
                    <span className="text-slate-900">{d.getDate()}</span>
                  </div>
                );
              })}

              {/* Grid Rows */}
              {["Cut", "Sew", "Finish", "Pack"].map((dept) => (
                <React.Fragment key={dept}>
                  <div className="flex items-center text-[10px] font-black text-slate-400 uppercase tracking-wider">
                    {dept}
                  </div>
                  {Array.from({ length: 28 }).map((_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() + i);
                    const dateStr = d.toISOString().split("T")[0];

                    const isOccupied = calendarData.find(
                      (item) =>
                        item.dept_name === dept && item.occupy_date === dateStr,
                    );

                    return (
                      <div
                        key={dateStr}
                        className={`group relative h-12 rounded-lg transition-all duration-300 shadow-sm ${
                          isOccupied
                            ? "bg-red-500 scale-95 shadow-red-100"
                            : "bg-slate-50 hover:bg-slate-100"
                        }`}
                      >
                        {isOccupied && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-30 bg-slate-900 text-white text-[9px] font-bold py-1.5 px-3 rounded-md whitespace-nowrap shadow-2xl">
                            STYLE: {isOccupied.style_name}
                            <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[4px] border-t-slate-900"></div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

// 别忘了在文件顶部引入 React 以使用 Fragment
import React from "react";
