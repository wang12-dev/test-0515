import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import apparelSpecs from "@/config/apparel-specs.json";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

export async function POST(request: Request) {
  try {
    const { styleName, category, totalUnits, dueDate } = await request.json();

    // 1. 获取基础数据
    const [{ data: depts }, { data: allSchedules }] = await Promise.all([
      supabase.from("factory_departments").select("*"),
      supabase
        .from("department_daily_schedule")
        .select("dept_name, occupy_date, occupied_units"),
    ]);

    const usageMap: Record<string, number> = {};
    allSchedules?.forEach((s) => {
      const key = `${s.dept_name}_${s.occupy_date}`;
      usageMap[key] = (usageMap[key] || 0) + s.occupied_units;
    });

    // @ts-ignore
    const specs = apparelSpecs.categories[category];
    const steps = ["Cut", "Sew", "Finish", "Pack"];
    const finalResults: any[] = [];
    let currentStepSearchDate = new Date();

    for (const step of steps) {
      const deptLimit =
        depts?.find((d) => d.dept_name === step)?.daily_capacity || 1000;
      const coeff = specs.resource_units_per_piece[step];

      // 计算本单需要的总点数 (例如 200 * 6.67 = 1334)
      let remainingUnits = totalUnits * coeff;

      let checkDate = new Date(currentStepSearchDate);
      let stepEndDateStr = "";

      while (remainingUnits > 0) {
        const dateStr = checkDate.toISOString().split("T")[0];
        const key = `${step}_${dateStr}`;
        const used = usageMap[key] || 0;
        const available = Math.max(0, deptLimit - used);

        if (available > 0) {
          const allocate = Math.min(remainingUnits, available);
          finalResults.push({
            dept_name: step,
            occupy_date: dateStr,
            occupied_units: Number(allocate.toFixed(2)), // 保留两位小数
          });
          remainingUnits -= allocate;
          stepEndDateStr = dateStr;
        }
        if (remainingUnits > 0) checkDate.setDate(checkDate.getDate() + 1);
      }
      // 顺序排：本工序彻底完工后的次日开始下一工序
      currentStepSearchDate = new Date(stepEndDateStr);
      currentStepSearchDate.setDate(currentStepSearchDate.getDate() + 1);
    }

    // 2. 写入数据库
    const { data: newOrder, error: oErr } = await supabase
      .from("production_orders")
      .insert([
        {
          style_name: styleName,
          category,
          total_units: totalUnits,
          start_date: finalResults[0].occupy_date,
          end_date: finalResults[finalResults.length - 1].occupy_date,
          due_date: dueDate || null,
        },
      ])
      .select()
      .single();

    if (oErr) throw oErr;
    await supabase
      .from("department_daily_schedule")
      .insert(finalResults.map((s) => ({ ...s, order_id: newOrder.id })));

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  const { data } = await supabase
    .from("production_orders")
    .select("*")
    .order("created_at", { ascending: false });
  return NextResponse.json(data || []);
}
