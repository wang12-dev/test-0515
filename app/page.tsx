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
  daily_capacity?: number; // 后端返回该部门当天的总产能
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

  // 获取数据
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
      return alert("Please fill all details");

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
      } else {
        const error = await res.json();
        alert(error.error || "Scheduling failed");
      }
    } catch (err) {
      alert("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 lg:p-8 font-sans text-slate-900">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex justify-between items-end border-b pb-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">
              SMART FACTORY <span className="text-indigo-600">APS</span>
            </h1>
            <p className="text-slate-500 font-medium">
              Sequential Waterfall Capacity Engine
            </p>
          </div>
          <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Logic
            </div>
            <div className="text-xs font-bold text-indigo-600">
              Step-by-Step Flow
            </div>
          </div>
        </header>

        <div className="grid grid-cols-12 gap-8">
          {/* 01. 订单录入 */}
          <div className="col-span-12 lg:col-span-4">
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 sticky top-8">
              <h2 className="text-sm font-bold mb-6 flex items-center gap-2">
                <span className="bg-slate-900 text-white w-5 h-5 flex items-center justify-center rounded-full text-[10px]">
                  1
                </span>
                Order Parameters
              </h2>
              <div className="space-y-5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Style Name
                  </label>
                  <input
                    type="text"
                    className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 focus:border-indigo-500 outline-none transition-all text-sm font-medium"
                    placeholder="PO #99201..."
                    value={order.styleName}
                    onChange={(e) =>
                      setOrder({ ...order, styleName: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Type
                    </label>
                    <select
                      className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 text-sm bg-white font-medium"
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
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Qty
                    </label>
                    <input
                      type="number"
                      className="w-full border-2 border-slate-100 p-3 rounded-2xl mt-1 text-sm font-medium"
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
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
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
                  {loading
                    ? "Calculating Flow..."
                    : "Calculate & Push to Shopfloor"}
                </button>
              </div>
            </div>
          </div>

          {/* 02. 生产清单 */}
          <div className="col-span-12 lg:col-span-8 bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
            <h2 className="text-sm font-bold mb-6 text-slate-400 uppercase tracking-widest">
              Production Sequence
            </h2>
            <div className="space-y-4">
              {savedOrders.length === 0 && (
                <div className="py-12 text-center text-slate-300 italic text-sm">
                  No orders in queue
                </div>
              )}
              {savedOrders.map((item) => {
                const isOverdue =
                  item.due_date &&
                  new Date(item.end_date) > new Date(item.due_date);
                return (
                  <div
                    key={item.id}
                    className="group border border-slate-100 hover:border-indigo-100 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-center transition-all bg-white hover:shadow-md"
                  >
                    <div className="space-y-1">
                      <div className="font-black text-slate-800">
                        {item.style_name}
                      </div>
                      <div className="text-[10px] flex items-center gap-2">
                        <span className="bg-slate-100 px-2 py-0.5 rounded uppercase font-bold text-slate-500">
                          {item.category}
                        </span>
                        <span className="font-bold text-indigo-600">
                          {item.total_units} units
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="text-[11px] font-bold">
                        <span className="text-slate-400">
                          {item.start_date}
                        </span>
                        <span className="mx-2 text-indigo-300">→</span>
                        <span
                          className={
                            isOverdue
                              ? "text-red-500 underline decoration-2"
                              : "text-slate-800"
                          }
                        >
                          {item.end_date}
                        </span>
                      </div>
                      {item.due_date && (
                        <div
                          className={`text-[9px] font-black uppercase mt-1 px-2 py-0.5 rounded ${isOverdue ? "bg-red-50 text-red-500" : "bg-green-50 text-green-600"}`}
                        >
                          {isOverdue
                            ? "⚠️ Delivery Risk"
                            : `Due: ${item.due_date}`}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 03. 产能负荷热力图 */}
        <section className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
            <div>
              <h2 className="text-xl font-black text-slate-900">
                4-Week Workload Matrix
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                Departmental Daily Capacity Consumption
              </p>
            </div>
            {/* 颜色说明 */}
            <div className="flex gap-4">
              {[
                { l: "Idle", c: "bg-slate-50" },
                { l: "Optimal", c: "bg-blue-200" },
                { l: "Heavy", c: "bg-yellow-300" },
                { l: "Critical", c: "bg-red-500" },
              ].map((status) => (
                <div key={status.l} className="flex items-center gap-1.5">
                  <div className={`w-3 h-3 rounded-sm ${status.c}`}></div>
                  <span className="text-[9px] font-black uppercase text-slate-400">
                    {status.l}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto pb-6">
            <div className="inline-grid grid-cols-[120px_repeat(28,_minmax(40px,_1fr))] gap-2">
              <div className=""></div>
              {Array.from({ length: 28 }).map((_, i) => {
                const d = new Date();
                d.setDate(d.getDate() + i);
                return (
                  <div
                    key={i}
                    className="text-[9px] text-slate-400 font-bold text-center flex flex-col pb-2"
                  >
                    <span className="opacity-50 tracking-tighter">
                      {d.toLocaleString("en", { weekday: "short" }).charAt(0)}
                    </span>
                    <span className="text-slate-800 text-xs">
                      {d.getDate()}
                    </span>
                  </div>
                );
              })}

              {["Cut", "Sew", "Finish", "Pack"].map((dept) => (
                <React.Fragment key={dept}>
                  <div className="flex items-center text-[11px] font-black text-slate-500 uppercase pr-4">
                    {dept}
                  </div>
                  {Array.from({ length: 28 }).map((_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() + i);
                    const dateStr = d.toISOString().split("T")[0];

                    // 计算这一天该部门的总负载
                    const dayEntries = calendarData.filter(
                      (c) => c.dept_name === dept && c.occupy_date === dateStr,
                    );
                    const totalOccupied = dayEntries.reduce(
                      (sum, ent) => sum + ent.occupied_units,
                      0,
                    );
                    // 假设每日产能为 1000 (或者从后端获取动态值)
                    const capacity = 1000;
                    const ratio = totalOccupied / capacity;

                    let colorClass = "bg-slate-50";
                    if (ratio > 0) colorClass = "bg-blue-200";
                    if (ratio > 0.4) colorClass = "bg-yellow-300";
                    if (ratio > 0.8) colorClass = "bg-red-500";

                    return (
                      <div
                        key={dateStr}
                        className={`group relative h-14 rounded-xl transition-all duration-300 ${colorClass}`}
                      >
                        {totalOccupied > 0 && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50 bg-slate-900 text-white p-3 rounded-xl shadow-2xl min-w-[150px]">
                            <div className="text-[10px] font-black border-b border-white/20 pb-1 mb-2 uppercase">
                              {dept} @ {dateStr}
                            </div>
                            {dayEntries.map((e, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between text-[10px] py-0.5"
                              >
                                <span className="opacity-70">
                                  {e.style_name}
                                </span>
                                <span className="font-mono">
                                  {e.occupied_units}u
                                </span>
                              </div>
                            ))}
                            <div className="mt-2 pt-1 border-t border-white/20 text-[10px] flex justify-between font-bold">
                              <span>LOAD:</span>
                              <span>{Math.round(ratio * 100)}%</span>
                            </div>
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
