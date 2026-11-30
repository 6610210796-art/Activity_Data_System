import ExcelJS from "exceljs";
import type { RowDataPacket } from "mysql2";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { excelSafeText } from "@/lib/excel-safe";
import {
  DASHBOARD_EXPORT_CONTENT_KEYS,
  formatContent,
  getSiteContent,
  type ContentKey,
} from "@/lib/content";
import {
  getAdminDashboardData,
  getAdminDashboardOptions,
  type DashboardFilters,
} from "@/lib/admin-dashboard-data";
import {
  addDashboardPastFilters,
  buildDashboardPlannedConditions,
} from "@/lib/admin-dashboard-query";
import { formatFiscalQuarterMonths } from "@/lib/admin-dashboard-metrics";
import { getPreviousQuarter } from "@/lib/past-activity-validation";

export const dynamic = "force-dynamic";

interface PastExportRow extends RowDataPacket {
  title: string;
  department_name: string | null;
  activity_type_name: string | null;
  start_date: string | null;
  end_date: string | null;
  total_participants: number | string;
  satisfaction_percent: number | string | null;
}

interface PlannedExportRow extends RowDataPacket {
  title: string;
  department_name: string | null;
  activity_type_name: string | null;
  expected_start: string | null;
  expected_end: string | null;
  date_status: "confirmed" | "unconfirmed";
  expected_participants: number | string;
}

function getIpAddress(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 45);
  }
  return request.headers.get("x-real-ip")?.slice(0, 45) ?? null;
}

function getSingleParam(value: string | string[] | null): string | null {
  return typeof value === "string" ? value : null;
}

function parseFilters(
  searchParams: URLSearchParams,
  options: Awaited<ReturnType<typeof getAdminDashboardOptions>>,
  defaultQuarter: { fiscalYear: number; quarterNo: number },
): DashboardFilters {
  const fiscalYearValue = Number(searchParams.get("fiscal_year"));
  const fiscalYear = options.fiscalYears.includes(fiscalYearValue)
    ? fiscalYearValue
    : defaultQuarter.fiscalYear;
  const quarterValue = Number(searchParams.get("quarter"));
  const quarterNo = options.quarters.some((quarter) => quarter.no === quarterValue)
    ? quarterValue
    : defaultQuarter.quarterNo;
  const departmentParam = getSingleParam(searchParams.get("department"));
  const departmentCode =
    departmentParam &&
    options.filterDepartments.some((department) => department.code === departmentParam)
      ? departmentParam
      : null;
  const activityTypeValue = Number(searchParams.get("activity_type"));
  const activityTypeId = options.filterActivityTypes.some(
    (activityType) => activityType.id === activityTypeValue,
  )
    ? activityTypeValue
    : null;

  return { fiscalYear, quarterNo, departmentCode, activityTypeId };
}

function styleHeader(worksheet: ExcelJS.Worksheet): void {
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  const header = worksheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0B3D7A" },
  };
  header.alignment = { vertical: "middle", horizontal: "center" };
}

function joinDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return "";
  if (start && end && start !== end) return `${start} – ${end}`;
  return start ?? end ?? "";
}

function sheetName(value: string): string {
  const cleaned = value.replace(/[:\\/?*[\]]/g, " ").trim();
  return excelSafeText(cleaned).slice(0, 31) || "Sheet";
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "session" }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const contentKeys: ContentKey[] = [
      ...DASHBOARD_EXPORT_CONTENT_KEYS,
      "dashboard.period.label",
      "dashboard.quarter.name",
      "dashboard.filter.department",
      "dashboard.filter.activity_type",
      "dashboard.stat.activities.title",
      "dashboard.stat.participants.title",
      "dashboard.stat.satisfaction.title",
      "dashboard.planned.summary",
      "dashboard.planned.confirmed",
      "dashboard.planned.unconfirmed",
      "dashboard.source",
      "form.option.inactive",
    ];
    const content = await getSiteContent(contentKeys);
    const defaultQuarter = getPreviousQuarter();
    const options = await getAdminDashboardOptions(
      defaultQuarter.fiscalYear,
      content["form.option.inactive"],
    );
    const filters = parseFilters(request.nextUrl.searchParams, options, defaultQuarter);
    const data = await getAdminDashboardData(filters, options);

    const pastConditions = [
      "pa.deleted_at IS NULL",
      "pa.fiscal_year = ?",
      "pa.quarter_no = ?",
    ];
    const pastParams: (number | string)[] = [filters.fiscalYear, filters.quarterNo];
    addDashboardPastFilters(pastConditions, pastParams, filters, true);

    const { conditions: plannedConditions, values: plannedParams } =
      buildDashboardPlannedConditions(filters, data.planQuarter);

    const [pastRows, plannedRows] = await Promise.all([
      getDb().execute<PastExportRow[]>(
        `SELECT pa.title,
                d.name_th AS department_name,
                at.name_th AS activity_type_name,
                DATE_FORMAT(pa.start_date, '%Y-%m-%d') AS start_date,
                DATE_FORMAT(pa.end_date, '%Y-%m-%d') AS end_date,
                pa.total_participants,
                pa.satisfaction_percent
         FROM past_activities pa
         LEFT JOIN departments d ON d.code = pa.main_department
         LEFT JOIN activity_types at ON at.id = pa.activity_type_id
         WHERE ${pastConditions.join(" AND ")}
         ORDER BY pa.start_date, pa.id`,
        pastParams,
      ),
      getDb().execute<PlannedExportRow[]>(
        `SELECT pa.title,
                d.name_th AS department_name,
                at.name_th AS activity_type_name,
                DATE_FORMAT(pa.expected_start, '%Y-%m-%d') AS expected_start,
                DATE_FORMAT(pa.expected_end, '%Y-%m-%d') AS expected_end,
                pa.date_status,
                pa.expected_participants
         FROM planned_activities pa
         LEFT JOIN departments d ON d.code = pa.main_department
         LEFT JOIN activity_types at ON at.id = pa.activity_type_id
         WHERE ${plannedConditions.join(" AND ")}
         ORDER BY pa.expected_start, pa.id`,
        plannedParams,
      ),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ระบบรวบรวมข้อมูลกิจกรรม";

    const periodLabel = formatContent(content["dashboard.period.label"], {
      quarter: filters.quarterNo,
      fiscalYear: filters.fiscalYear,
      range: formatFiscalQuarterMonths(filters),
    });
    const planQuarterLabel = formatContent(content["dashboard.quarter.name"], {
      quarter: data.planQuarter.quarterNo,
    });
    const plannedSummary = formatContent(content["dashboard.planned.summary"], {
      count: data.plannedSummary.activityCount,
      confirmed: data.plannedSummary.confirmedCount,
      people: data.plannedSummary.expectedParticipants,
    });

    const kpiSheet = workbook.addWorksheet(sheetName(content["dashboard.export.sheet.kpi"]));
    styleHeader(kpiSheet);
    kpiSheet.columns = [{ width: 38 }, { width: 52 }];
    kpiSheet.addRow([
      content["dashboard.export.header.metric"],
      content["dashboard.export.header.value"],
    ]);
    kpiSheet.addRow([content["dashboard.export.header.period"], excelSafeText(periodLabel)]);
    kpiSheet.addRow([
      content["dashboard.stat.activities.title"],
      data.current.activityCount,
    ]);
    kpiSheet.addRow([content["dashboard.stat.participants.title"], data.current.participants]);
    kpiSheet.addRow([
      content["dashboard.stat.satisfaction.title"],
      data.current.satisfactionAverage ?? "",
    ]);
    kpiSheet.addRow([content["dashboard.export.planned_summary"], excelSafeText(plannedSummary)]);
    kpiSheet.addRow([content["dashboard.source"], ""]);

    const departmentSheet = workbook.addWorksheet(
      sheetName(content["dashboard.export.sheet.department"]),
    );
    styleHeader(departmentSheet);
    departmentSheet.columns = [{ width: 42 }, { width: 18 }];
    departmentSheet.addRow([
      content["dashboard.filter.department"],
      content["dashboard.export.header.count"],
    ]);
    for (const department of data.departmentCounts) {
      departmentSheet.addRow([
        excelSafeText(department.name),
        department.activityCount,
      ]);
    }

    const activityTypeSheet = workbook.addWorksheet(
      sheetName(content["dashboard.export.sheet.activity_type"]),
    );
    styleHeader(activityTypeSheet);
    activityTypeSheet.columns = [{ width: 42 }, { width: 18 }, { width: 16 }];
    activityTypeSheet.addRow([
      content["dashboard.filter.activity_type"],
      content["dashboard.export.header.count"],
      content["dashboard.export.header.ratio"],
    ]);
    const activityTypeNameById = new Map(
      options.activityTypes.map((type) => [type.id, type.name_th]),
    );
    const activityTypeTotal = data.activityTypeCounts.reduce(
      (total, item) => total + item.activityCount,
      0,
    );
    for (const item of data.activityTypeCounts) {
      const ratio =
        activityTypeTotal > 0
          ? Number(((item.activityCount / activityTypeTotal) * 100).toFixed(1))
          : "";
      activityTypeSheet.addRow([
        excelSafeText(activityTypeNameById.get(item.id) ?? ""),
        item.activityCount,
        ratio,
      ]);
    }

    const activitiesSheet = workbook.addWorksheet(
      sheetName(content["dashboard.export.sheet.activities"]),
    );
    styleHeader(activitiesSheet);
    activitiesSheet.columns = [
      { width: 22 },
      { width: 40 },
      { width: 30 },
      { width: 26 },
      { width: 26 },
      { width: 18 },
      { width: 18 },
      { width: 16 },
    ];
    activitiesSheet.addRow([
      content["dashboard.export.header.category"],
      content["dashboard.export.header.title"],
      content["dashboard.export.header.department"],
      content["dashboard.export.header.type"],
      content["dashboard.export.header.date"],
      content["dashboard.export.header.participants"],
      content["dashboard.export.header.satisfaction"],
      content["dashboard.export.header.status"],
    ]);

    for (const item of pastRows[0]) {
      const satisfaction =
        item.satisfaction_percent === null || item.satisfaction_percent === undefined
          ? ""
          : Number(item.satisfaction_percent);
      activitiesSheet.addRow([
        excelSafeText(content["dashboard.export.past"]),
        excelSafeText(item.title),
        excelSafeText(item.department_name ?? ""),
        excelSafeText(item.activity_type_name ?? ""),
        excelSafeText(joinDateRange(item.start_date, item.end_date)),
        Number(item.total_participants),
        satisfaction,
        "",
      ]);
    }

    const plannedLabel = `${content["dashboard.export.planned"]} (${planQuarterLabel})`;
    for (const item of plannedRows[0]) {
      activitiesSheet.addRow([
        excelSafeText(plannedLabel),
        excelSafeText(item.title),
        excelSafeText(item.department_name ?? ""),
        excelSafeText(item.activity_type_name ?? ""),
        excelSafeText(joinDateRange(item.expected_start, item.expected_end)),
        Number(item.expected_participants),
        "",
        excelSafeText(
          item.date_status === "confirmed"
            ? content["dashboard.planned.confirmed"]
            : content["dashboard.planned.unconfirmed"],
        ),
      ]);
    }

    const buffer = await workbook.xlsx.writeBuffer();
    await getDb().execute(
      `INSERT INTO audit_logs (user_id, action, entity, detail, ip_address)
       VALUES (?, 'export.dashboard', 'dashboard', ?, ?)`,
      [
        user.id,
        JSON.stringify({
          filters,
          pastRows: pastRows[0].length,
          plannedRows: plannedRows[0].length,
        }),
        getIpAddress(request),
      ],
    );

    const filename = `dashboard-report-${filters.fiscalYear}-Q${filters.quarterNo}.xlsx`;
    return new NextResponse(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Admin dashboard Excel export failed", error);
    return NextResponse.json({ error: "export.failed" }, { status: 500 });
  }
}
