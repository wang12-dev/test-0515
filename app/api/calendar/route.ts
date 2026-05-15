import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET() {
  try {
    // 获取未来 28 天的所有占用数据
    // 使用外键关联 production_orders 表获取 style_name
    const { data, error } = await supabase
      .from("department_daily_schedule")
      .select(
        `
        occupy_date,
        dept_name,
        production_orders (
          style_name
        )
      `,
      )
      .order("occupy_date", { ascending: true });

    if (error) throw error;

    // 扁平化数据结构，方便前端直接通过 find() 查找
    const formattedData = data.map((item: any) => ({
      occupy_date: item.occupy_date,
      dept_name: item.dept_name,
      style_name: item.production_orders?.style_name || "Unknown Order",
    }));

    return NextResponse.json(formattedData);
  } catch (err: any) {
    console.error("Calendar Fetch Error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
