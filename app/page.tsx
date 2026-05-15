"use client";

import React, { useState, useMemo, useEffect } from "react";
import apparelSpecs from "@/config/apparel-specs.json";

type CategoryKey = keyof typeof apparelSpecs.categories;

interface SavedOrder {
  id: string;
  style_name: string;
  category: string;
  start_date: string;
  end_date: string;
  due_date: string;
  total_units: number;
}

interface CalendarEntry {
  occupy_date: string;
  dept_name: string;
  style_name: string;
  occupied_units: number;
}

export default function CapacityPlanner() {
  const [loading, setLoading] = useState(false);
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>([]);
  const [calendarData, setCalendarData] = useState<CalendarEntry[]>([]);

  const [order, setOrder] = useState({
    styleName: "",
    category: "T-Shirt" as CategoryKey,
    totalUnits: 0,
    dueDate: "",
  });

  const fetchData = async () => {
    try {
      const t = Date.now();
      const [orderRes, calendarRes] = await Promise.all([
        fetch(`/api/schedule?t=${t}`, { cache: "no-store" }),
        fetch(`/api/calendar?t=${t}`, { cache: "no-store" }),
      ]);
      const orders = await orderRes.json();
      const calendar = await calendarRes.json();
      setSavedOrders(Array.isArray(orders) ? orders : []);
      setCalendarData(Array.isArray(calendar) ? calendar : []);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveOrder = async () => {
    if (!order.styleName || order.totalUnits <= 0)
      return alert("Please fill details");
    setLoading(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      });
      if (res.ok) {
        setOrder({
          styleName: "",
          category: "T-Shirt",
          totalUnits: 0,
          dueDate: "",
        });
        await fetchData();
      }
    } catch (err) {
      alert("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 lg:p-8 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8 pb-20">
        <header className="flex justify-between items-end border-b pb-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight italic">
              SMART FACTORY <span className="text-indigo-600">APS</span>
            </h1>
            <p className="text-slate-500 font-medium">
              Smart Capacity Distribution Engine
            </p>
          </div>
          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              Auto-Balancing Active
            </span>
          </div>
        </header>

        <div className="grid grid-cols-12 gap-8">
          {/* Order Entry */}
          <div className="col-span-12 lg:col-span-4">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 sticky top-8">
              <h2 className="text-[10px] font-black mb-6 text-slate-400 uppercase tracking-widest">
                01. Order Input
              </h2>
              <div className="space-y-5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Style Name
                  </label>
                  <input
                    type="text"
                    className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 focus:border-indigo-500 outline-none transition-all text-sm font-medium"
                    value={order.styleName}
                    onChange={(e) =>
                      setOrder({ ...order, styleName: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Type
                    </label>
                    <select
                      className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 text-sm bg-white font-medium outline-none"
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
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Qty
                    </label>
                    <input
                      type="number"
                      className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 text-sm font-medium"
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
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase">
                    Deadline
                  </label>
                  <input
                    type="date"
                    className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 text-sm font-medium"
                    value={order.dueDate}
                    onChange={(e) =>
                      setOrder({ ...order, dueDate: e.target.value })
                    }
                  />
                </div>
                <button
                  onClick={handleSaveOrder}
                  disabled={loading}
                  className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl hover:bg-indigo-600 transition-all shadow-xl active:scale-95 disabled:opacity-50 text-xs uppercase tracking-widest"
                >
                  {loading ? "Processing..." : "Confirm Schedule"}
                </button>
              </div>
            </div>
          </div>

          {/* Production List */}
          <div className="col-span-12 lg:col-span-8 bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-[10px] font-black mb-6 text-slate-400 uppercase tracking-widest">
              02. Live Sequence
            </h2>
            <div className="space-y-4">
              {savedOrders.map((item) => {
                const isOverdue =
                  item.due_date &&
                  new Date(item.end_date) > new Date(item.due_date);
                return (
                  <div
                    key={item.id}
                    className="border border-slate-100 p-4 rounded-2xl flex justify-between items-center bg-white hover:border-indigo-100 transition-all"
                  >
                    <div>
                      <div className="font-black text-slate-800 tracking-tight">
                        {item.style_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">
                        {item.category} • {item.total_units} Units
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-bold text-slate-700">
                        {item.start_date}{" "}
                        <span className="text-indigo-300">→</span>{" "}
                        <span
                          className={isOverdue ? "text-red-500 underline" : ""}
                        >
                          {item.end_date}
                        </span>
                      </div>
                      {item.due_date && (
                        <div
                          className={`text-[9px] font-black uppercase ${isOverdue ? "text-red-500" : "text-green-600"}`}
                        >
                          Target: {item.due_date}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dynamic Capacity Matrix */}
        <section className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
          <div className="mb-10">
            <h2 className="text-xl font-black text-slate-900 tracking-tight">
              4-Week Workload Matrix
            </h2>
            <p className="text-xs text-slate-400 font-medium mt-1">
              Smart positioning tooltips based on row level
            </p>
          </div>

          <div className="overflow-x-auto pb-4">
            <div className="inline-grid grid-cols-[120px_repeat(28,_minmax(40px,_1fr))] gap-2 px-1">
              <div className=""></div>
              {Array.from({ length: 28 }).map((_, i) => {
                const d = new Date();
                d.setDate(d.getDate() + i);
                return (
                  <div
                    key={i}
                    className="text-[9px] text-slate-400 font-bold text-center flex flex-col pb-2"
                  >
                    <span className="opacity-40">
                      {d.toLocaleString("en", { weekday: "short" }).charAt(0)}
                    </span>
                    <span className="text-slate-900 text-[11px] font-black">
                      {d.getDate()}
                    </span>
                  </div>
                );
              })}

              {["Cut", "Sew", "Finish", "Pack"].map((dept, rowIndex) => {
                // 逻辑：前两行向下弹 (down)，后两行向上弹 (up)
                const isTopHalf = rowIndex < 2;

                return (
                  <React.Fragment key={dept}>
                    <div className="flex items-center text-[10px] font-black text-slate-400 uppercase pr-4">
                      {dept}
                    </div>
                    {Array.from({ length: 28 }).map((_, i) => {
                      const d = new Date();
                      d.setDate(d.getDate() + i);
                      const dateStr = d.toISOString().split("T")[0];
                      const dayEntries = calendarData.filter(
                        (c) =>
                          c.dept_name === dept && c.occupy_date === dateStr,
                      );
                      const totalOccupied = dayEntries.reduce(
                        (sum, ent) => sum + ent.occupied_units,
                        0,
                      );
                      const ratio = totalOccupied / 1000;

                      let colorClass = "bg-slate-50";
                      if (ratio > 0)
                        colorClass = "bg-blue-100 hover:bg-blue-200";
                      if (ratio > 0.4)
                        colorClass = "bg-yellow-200 hover:bg-yellow-300";
                      if (ratio > 0.8)
                        colorClass = "bg-red-500 hover:bg-red-600";

                      return (
                        <div
                          key={dateStr}
                          className={`group relative h-14 rounded-xl transition-all duration-300 ${colorClass}`}
                        >
                          {totalOccupied > 0 && (
                            <div
                              className={`
                              absolute left-1/2 -translate-x-1/2 hidden group-hover:block z-[100] 
                              bg-slate-900 text-white p-4 rounded-2xl shadow-2xl min-w-[180px]
                              animate-in fade-in duration-200
                              ${isTopHalf ? "top-full mt-3" : "bottom-full mb-3"}
                            `}
                            >
                              {/* 动态小箭头 */}
                              <div
                                className={`
                                absolute left-1/2 -translate-x-1/2 w-0 h-0 
                                border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent
                                ${
                                  isTopHalf
                                    ? "bottom-full border-b-[6px] border-b-slate-900"
                                    : "top-full border-t-[6px] border-t-slate-900"
                                }
                              `}
                              ></div>

                              <div className="text-[10px] font-black border-b border-white/20 pb-2 mb-2 uppercase tracking-widest text-indigo-300">
                                {dept} • {dateStr}
                              </div>

                              <div className="space-y-2 max-h-[100px] overflow-y-auto pr-1">
                                {dayEntries.map((e, idx) => (
                                  <div
                                    key={idx}
                                    className="flex justify-between text-[10px] font-medium"
                                  >
                                    <span className="opacity-70 truncate pr-4">
                                      {e.style_name}
                                    </span>
                                    <span className="font-mono text-white">
                                      {e.occupied_units}u
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <div className="mt-3 pt-2 border-t border-white/20 flex justify-between items-center">
                                <span className="text-[9px] font-black opacity-40 uppercase">
                                  Total Load
                                </span>
                                <span className="text-xs font-black">
                                  {Math.round(ratio * 100)}%
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
