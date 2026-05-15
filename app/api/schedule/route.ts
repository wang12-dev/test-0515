import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * GET: 获取所有订单列表
 * 修复 405 Method Not Allowed 错误
 */
export async function GET() {
  try {
    const { data, error } = await supabase
      .from("production_orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (err: any) {
    console.error("Schedule GET Error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST: 阶梯式排产逻辑
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { styleName, category, totalUnits, dueDate } = body;

    // 1. 获取部门产能限制 (来自 factory_departments 表)
    const { data: deptLimits, error: limitError } = await supabase
      .from("factory_departments")
      .select("*");

    if (limitError || !deptLimits)
      throw new Error("Could not fetch factory limits");

    // 定义工序顺序
    const steps = ["Cut", "Sew", "Finish", "Pack"];
    const scheduleResults: any[] = [];
    let currentSearchStartDate = new Date();

    // 2. 核心：阶梯式瀑布排产算法
    for (const step of steps) {
      const deptLimit = deptLimits.find((d) => d.dept_name === step);
      const dailyCapacity = deptLimit?.daily_capacity || 800; // 假设你的上限是 800

      let unitsLeftToSchedule = totalUnits;
      let stepStartDate: string | null = null;
      let stepEndDate: string | null = null;

      let checkDate = new Date(currentSearchStartDate);

      // 只要还没排完，就一直往后的日期找
      while (unitsLeftToSchedule > 0) {
        const dateStr = checkDate.toISOString().split("T")[0];

        // 1. 检查这一天已经被占用了多少
        const { data: existingEntries } = await supabase
          .from("department_daily_schedule")
          .select("occupied_units")
          .eq("dept_name", step)
          .eq("occupy_date", dateStr);

        const alreadyUsed =
          existingEntries?.reduce(
            (sum, item) => sum + item.occupied_units,
            0,
          ) || 0;
        const availableToday = dailyCapacity - alreadyUsed;

        // 2. 如果今天还有余量
        if (availableToday > 0) {
          // 如果需要 1000，今天剩 800，那么今天只排 800
          const unitsToPutToday = Math.min(unitsLeftToSchedule, availableToday);

          if (!stepStartDate) stepStartDate = dateStr;
          stepEndDate = dateStr;

          // 关键：每一天都要生成一条独立的记录存入数组
          scheduleResults.push({
            dept_name: step,
            occupy_date: dateStr,
            occupied_units: unitsToPutToday,
          });

          // 减去今天已经排掉的量
          unitsLeftToSchedule -= unitsToPutToday;
        }

        // 3. 无论今天有没有排满，只要 unitsLeftToSchedule > 0，就要看“明天”
        if (unitsLeftToSchedule > 0) {
          checkDate.setDate(checkDate.getDate() + 1);
        }

        // 安全退出
        if (
          checkDate.getTime() >
          new Date().getTime() + 365 * 24 * 60 * 60 * 1000
        )
          break;
      }

      // 下一道工序的起始搜索日 = 本工序最后一天 + 1
      if (stepEndDate) {
        const lastDay = new Date(stepEndDate);
        currentSearchStartDate = new Date(lastDay);
        currentSearchStartDate.setDate(currentSearchStartDate.getDate() + 1);
      }
    }

    // 3. 写入数据库
    // A. 插入主订单表
    const { data: newOrder, error: orderError } = await supabase
      .from("production_orders")
      .insert([
        {
          style_name: styleName,
          category,
          total_units: totalUnits,
          start_date: scheduleResults[0].occupy_date,
          end_date: scheduleResults[scheduleResults.length - 1].occupy_date,
          due_date: dueDate || null,
        },
      ])
      .select()
      .single();

    if (orderError) throw orderError;

    // B. 插入排期明细表
    const finalSchedule = scheduleResults.map((s) => ({
      ...s,
      order_id: newOrder.id,
    }));

    const { error: scheduleError } = await supabase
      .from("department_daily_schedule")
      .insert(finalSchedule);

    if (scheduleError) throw scheduleError;

    return NextResponse.json({ success: true, order: newOrder });
  } catch (err: any) {
    console.error("Schedule POST Error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
