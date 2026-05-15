import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("department_daily_schedule")
      .select(
        `
        occupy_date,
        dept_name,
        occupied_units,
        production_orders (
          style_name
        )
      `,
      )
      .order("occupy_date", { ascending: true });

    if (error) throw error;

    // 格式化数据，确保 style_name 能被前端解析
    const formattedData =
      data?.map((item: any) => ({
        occupy_date: item.occupy_date,
        dept_name: item.dept_name,
        occupied_units: item.occupied_units,
        style_name: item.production_orders?.style_name || "Unknown",
      })) || [];

    return NextResponse.json(formattedData);
  } catch (err: any) {
    console.error("Calendar GET Error:", err.message);
    // 即使出错也返回一个空数组，防止前端 json() 解析报错
    return NextResponse.json([], { status: 500 });
  }
}
