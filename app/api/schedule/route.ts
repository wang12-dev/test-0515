import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// 初始化 Supabase 客户端
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * 辅助工具：增加日期
 */
function addDays(date: Date | string, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * 辅助工具：格式化为 YYYY-MM-DD
 */
function formatDate(date: Date): string {
  const offset = date.getTimezoneOffset();
  const adjustedDate = new Date(date.getTime() - offset * 60 * 1000);
  return adjustedDate.toISOString().split("T")[0];
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { styleName, category, totalUnits, analysis } = body;

    // 1. 整理四个部门的技术需求天数
    const processDays = [
      { name: "Cut", days: Math.max(analysis.cutDays, 1) },
      { name: "Sew", days: Math.max(analysis.sewDays, 1) },
      { name: "Finish", days: Math.max(analysis.finishDays, 1) },
      { name: "Pack", days: Math.max(analysis.packDays, 1) },
    ];

    // 找到耗时最长的工序作为订单的总跨度参考
    const bottomLine = processDays.reduce((prev, current) =>
      prev.days > current.days ? prev : current,
    );

    // 2. 【核心逻辑】寻找全厂的“第一个空档日” (First Free Day)
    // 我们查询日历表中所有部门的最晚占用日期，确保新订单开始时，所有部门都已准备就绪
    const { data: lastGlobalEntry, error: fetchError } = await supabase
      .from("department_daily_schedule")
      .select("occupy_date")
      .order("occupy_date", { ascending: false })
      .limit(1);

    if (fetchError) throw fetchError;

    let startDate = new Date();
    // 如果全厂已有排期，从“全厂最后完工日”的下一天开始
    if (lastGlobalEntry && lastGlobalEntry.length > 0) {
      startDate = addDays(lastGlobalEntry[0].occupy_date, 1);
    }

    // 计算订单的逻辑结束日期（以瓶颈工序为准）
    const endDate = addDays(startDate, bottomLine.days - 1);

    // 3. 写入订单主表 production_orders
    const { data: newOrder, error: orderError } = await supabase
      .from("production_orders")
      .insert([
        {
          style_name: styleName,
          category: category,
          total_units: totalUnits,
          cut_man_days: analysis.cutDays,
          sew_man_days: analysis.sewDays,
          finish_man_days: analysis.finishDays,
          pack_man_days: analysis.packDays,
          bottleneck_process: bottomLine.name,
          start_date: formatDate(startDate),
          end_date: formatDate(endDate),
          created_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (orderError) throw orderError;

    // 4. 【核心逻辑】全工序“填坑”
    // 遍历每一个部门，根据它们各自需要的技术天数，在日历上标记占用
    const scheduleEntries: any[] = [];

    processDays.forEach((dept) => {
      for (let i = 0; i < dept.days; i++) {
        scheduleEntries.push({
          order_id: newOrder.id,
          dept_name: dept.name,
          occupy_date: formatDate(addDays(startDate, i)),
        });
      }
    });

    // 批量存入占用记录
    const { error: scheduleError } = await supabase
      .from("department_daily_schedule")
      .insert(scheduleEntries);

    if (scheduleError) throw scheduleError;

    return NextResponse.json({
      success: true,
      order: newOrder,
      scheduledFrom: formatDate(startDate),
      scheduledTo: formatDate(endDate),
    });
  } catch (err: any) {
    console.error("Schedule Engine Error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// 获取订单列表，用于同步 UI
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("production_orders")
      .select("*")
      .order("start_date", { ascending: true }); // 按排产日期排序更直观

    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
