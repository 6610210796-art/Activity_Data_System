import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartColumnIncreasing,
  Image as ImageIcon,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  formatFiscalQuarterMonths,
  formatPlannedDateMonth,
  formatPlannedDateRange,
  getActivityTypePresentation,
} from "@/lib/admin-dashboard-metrics";
import type {
  AdminDashboardData,
  DashboardOptions,
} from "@/lib/admin-dashboard-data";
import { DashboardFilterControls } from "@/components/dashboard-filter-controls";
import { DashboardCaptureProvider, DashboardExportButton } from "@/components/dashboard-export";
import { ClearFiltersButton } from "@/components/clear-filters-button";
import { formatContent, type SiteContent } from "@/lib/content";

interface AdminDashboardProps {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}

const numberFormatter = new Intl.NumberFormat("th-TH");
const decimalFormatter = new Intl.NumberFormat("th-TH", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

function formatDecimal(value: number): string {
  return decimalFormatter.format(value);
}

function getPeriodLabel(
  content: SiteContent,
  fiscalYear: number,
  quarterNo: number,
): string {
  return formatContent(content["dashboard.period.label"], {
    quarter: quarterNo,
    fiscalYear,
    range: formatFiscalQuarterMonths({ fiscalYear, quarterNo }),
  });
}

function Delta({
  value,
  description,
  unit = "",
  percentage = false,
  decimal = false,
}: {
  value: number;
  description: string;
  unit?: string;
  percentage?: boolean;
  decimal?: boolean;
}) {
  const isPositive = value > 0;
  const isNegative = value < 0;
  const formattedValue = percentage
    ? `${formatDecimal(Math.abs(value))}%`
    : `${
        decimal
          ? formatDecimal(Math.abs(value))
          : formatNumber(Math.abs(value))
      }${unit}`;
  const Icon = isNegative ? ArrowDownRight : ArrowUpRight;
  const sign = isPositive ? "+" : isNegative ? "−" : "";

  return (
    <p
      className={`dashboard-delta ${
        isPositive
          ? "dashboard-delta-positive"
          : isNegative
            ? "dashboard-delta-negative"
            : "dashboard-delta-neutral"
      }`}
    >
      {value !== 0 ? <Icon aria-hidden="true" size={15} /> : null}
      <strong>
        {sign}
        {formattedValue}
      </strong>
      <span>{description}</span>
    </p>
  );
}

type DashboardIconKind =
  | "department"
  | "activityType"
  | "participant"
  | "trend"
  | "sparkles"
  | "calendar";

function DashboardIcon({ kind }: { kind: DashboardIconKind }) {
  const paths = {
    department: (
      <>
        <path d="M4 20h16" />
        <path d="M7 20v-8" />
        <path d="M12 20V5" />
        <path d="M17 20v-5" />
      </>
    ),
    activityType: (
      <>
        <path d="M12 3a9 9 0 1 0 9 9h-9V3Z" />
        <path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5Z" />
      </>
    ),
    participant: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 20c0-3.3 2.5-6 5.5-6s5.5 2.7 5.5 6" />
        <path d="M16 5.5a3 3 0 0 1 0 5.5" />
        <path d="M17 14c2.3.7 4 2.7 4 6" />
      </>
    ),
    trend: (
      <>
        <path d="M3 20h18" />
        <path d="m4 15 5-5 4 3 7-8" />
        <path d="M17 5h3v3" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3Z" />
        <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.8}
      viewBox="0 0 24 24"
    >
      {paths[kind]}
    </svg>
  );
}

function ChartHeadingIcon({ kind }: { kind: DashboardIconKind }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EDF6FE] text-[#1473E6]">
      <DashboardIcon kind={kind} />
    </span>
  );
}

function ChartFooter({
  label,
  tone = "blue",
}: {
  label: string;
  tone?: "blue" | "teal";
}) {
  const boxClassName =
    tone === "teal"
      ? "bg-[#F0FDFA] text-[#115E59]"
      : "bg-[#F4F9FE] text-[#0A2667]";
  const dotClassName = tone === "teal" ? "bg-[#0D9488]" : "bg-[#1473E6]";

  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      <p
        className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium ${boxClassName}`}
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClassName}`}
        />
        <span>{label}</span>
      </p>
    </div>
  );
}

type StatCardVariant = "primary" | "secondary" | "quality";

const STAT_CARD_PRESENTATION: Record<
  StatCardVariant,
  {
    icon: typeof TrendingUp;
    backgroundClassName: string;
    shadowClassName: string;
    iconClassName: string;
    iconPositionClassName: string;
    iconSizeClassName: string;
    titleClassName: string;
    valueClassName: string;
    numberShadowClassName: string;
    unitClassName: string;
    unitSizeClassName: string;
    supportClassName: string;
  }
> = {
  primary: {
    icon: ChartColumnIncreasing,
    backgroundClassName:
      "bg-gradient-to-br from-[#0A2667] via-[#0F4997] to-[#1473E6]",
    shadowClassName: "shadow-md",
    iconClassName: "text-white/25",
    iconPositionClassName: "right-4 bottom-3",
    iconSizeClassName: "h-20 w-20 sm:h-24 sm:w-24",
    titleClassName: "text-blue-100",
    valueClassName: "text-white",
    numberShadowClassName: "drop-shadow-sm",
    unitClassName: "text-blue-100",
    unitSizeClassName: "text-xl font-semibold",
    supportClassName: "text-blue-100",
  },
  secondary: {
    icon: Users,
    backgroundClassName:
      "bg-gradient-to-br from-[#0D62D6] via-[#1B84F1] to-[#38BDF8]",
    shadowClassName: "shadow-md",
    iconClassName: "text-white/25",
    iconPositionClassName: "right-4 bottom-3",
    iconSizeClassName: "h-24 w-24 sm:h-28 sm:w-28",
    titleClassName: "text-white/95",
    valueClassName: "text-white",
    numberShadowClassName: "drop-shadow-sm",
    unitClassName: "text-white/95",
    unitSizeClassName: "text-xl font-semibold",
    supportClassName: "text-white/90",
  },
  quality: {
    icon: TrendingUp,
    backgroundClassName:
      "border border-[#93C5FD] bg-gradient-to-b from-[#E0F0FE] via-[#EDF6FF] to-white",
    shadowClassName: "shadow-sm",
    iconClassName: "text-[#1473E6]/20",
    iconPositionClassName: "right-5 bottom-4",
    iconSizeClassName: "h-20 w-20 sm:h-24 sm:w-24",
    titleClassName: "text-[#0A2667]",
    valueClassName: "text-[#1473E6]",
    numberShadowClassName: "",
    unitClassName: "text-[#1473E6]",
    unitSizeClassName: "text-2xl font-bold",
    supportClassName: "text-[#334155]",
  },
};

function StatCard({
  variant,
  title,
  value,
  unit,
  supportingText,
  delta,
}: {
  variant: StatCardVariant;
  title: string;
  value: string;
  unit?: string;
  supportingText?: string;
  delta?: {
    value: number;
    description: string;
    unit?: string;
    percentage?: boolean;
    decimal?: boolean;
  };
}) {
  const presentation = STAT_CARD_PRESENTATION[variant];
  const Icon = presentation.icon;

  return (
    <section
      className={`dashboard-stat-card dashboard-stat-card-${variant} relative flex h-full flex-col overflow-hidden rounded-2xl p-5 sm:p-6 ${presentation.backgroundClassName} ${presentation.shadowClassName}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute z-0 select-none ${presentation.iconPositionClassName} ${presentation.iconClassName}`}
      >
        <Icon className={presentation.iconSizeClassName} strokeWidth={1.2} />
        {variant === "quality" ? (
          <Sparkles
            className="absolute -top-1 right-2 h-8 w-8"
            strokeWidth={1.2}
          />
        ) : null}
      </div>
      <div className="relative z-10">
        <h2
          className={`min-h-12 text-base font-semibold ${presentation.titleClassName}`}
        >
          {title}
        </h2>
        <div className="mt-3 sm:mt-4">
          <p className={`dashboard-stat-value ${presentation.valueClassName}`}>
            <strong
              className={`dashboard-stat-number font-dashboard-number text-5xl leading-none tracking-tight sm:text-6xl ${presentation.numberShadowClassName}`}
            >
              {value}
            </strong>
            {unit ? (
              <span
                className={`${presentation.unitSizeClassName} ${presentation.unitClassName}`}
              >
                {unit}
              </span>
            ) : null}
          </p>
          {supportingText ? (
            <p
              className={`dashboard-stat-support mt-1.5 text-xs sm:text-sm ${presentation.supportClassName}`}
            >
              {supportingText}
            </p>
          ) : null}
          {delta ? (
            <Delta
              description={delta.description}
              percentage={delta.percentage}
              decimal={delta.decimal}
              unit={delta.unit}
              value={delta.value}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}

function DashboardFilters({
  content,
  data,
  options,
}: AdminDashboardProps) {
  return <DashboardFilterControls content={content} data={data} options={options} />;
}

function DepartmentStatus({
  content,
  data,
  options,
}: AdminDashboardProps) {
  const submittedCount = data.submittedDepartmentCodes.length;
  return (
    <aside className="dashboard-submission">
      <p>
        {formatContent(content["dashboard.submission.summary"], {
          submitted: formatNumber(submittedCount),
          total: formatNumber(data.activeDepartmentCount),
        })}
      </p>
      <div className="dashboard-department-statuses">
        {options.activeDepartments.map((department) => {
          const submitted = data.submittedDepartmentCodes.includes(
            department.code,
          );
          return (
            <span
              className={`dashboard-status-pill ${submitted ? "dashboard-status-sent" : "dashboard-status-pending"} ${department.code === data.filters.departmentCode ? "dashboard-status-selected" : ""}`}
              key={department.code}
              aria-current={department.code === data.filters.departmentCode ? "true" : undefined}
              title={
                submitted
                  ? content["dashboard.submission.sent"]
                  : content["dashboard.submission.pending"]
              }
            >
              {department.code}
            </span>
          );
        })}
      </div>
    </aside>
  );
}

function DepartmentChart({
  content,
  data,
  selectedDepartment,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  selectedDepartment: string | null;
}) {
  const maxCount = Math.max(
    1,
    ...data.departmentCounts.map((department) => department.activityCount),
  );
  return (
    <section className="dashboard-chart-card flex h-full flex-col justify-between">
      <div
        aria-hidden="true"
        className="dashboard-chart-accent absolute inset-x-0 top-0 h-1 w-full bg-gradient-to-r from-[#0A2667] to-[#1473E6]"
      />
      <header className="dashboard-chart-heading flex items-start gap-2.5">
        <ChartHeadingIcon kind="department" />
        <div className="min-w-0">
          <h2>{content["dashboard.chart.department.title"]}</h2>
          <p>
            {formatContent(content["dashboard.chart.department.subtitle"], {
              affiliations: formatNumber(data.departmentAffiliations),
              activities: formatNumber(data.departmentChartActivityCount),
            })}
          </p>
        </div>
      </header>
      <div className="my-auto py-2">
        {data.departmentChartActivityCount === 0 ? (
          <p className="dashboard-empty">{content["dashboard.chart.empty"]}</p>
        ) : (
          <div className="dashboard-horizontal-chart">
            {data.departmentCounts.map((department) => (
              <div className="dashboard-bar-row" key={department.code}>
                <span
                  className="dashboard-bar-label"
                  title={department.name}
                >
                  {department.code}
                </span>
                <div className="dashboard-bar-track">
                  <span
                    className={
                      department.code === selectedDepartment
                        ? "dashboard-bar dashboard-bar-selected"
                        : "dashboard-bar"
                    }
                    style={{
                      width: `${(department.activityCount / maxCount) * 100}%`,
                    }}
                    title={department.name}
                  />
                </div>
                <strong className="font-dashboard-number">{formatNumber(department.activityCount)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ActivityTypeChart({
  content,
  data,
  options,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}) {
  const total = data.current.activityCount;
  const circumference = 2 * Math.PI * 52;
  const typeNames = new Map(
    options.activityTypes.map((activityType) => [
      activityType.id,
      activityType.name_th,
    ]),
  );
  const categories = data.activityTypeCounts.map((entry) => ({
    ...entry,
    ...getActivityTypePresentation(
      entry.id,
      typeNames.get(entry.id) ?? "",
    ),
  }));
  const nonEmptyCategories = categories.filter(
    (category) => category.activityCount > 0,
  );
  const topCategory = nonEmptyCategories.reduce<
    (typeof nonEmptyCategories)[number] | null
  >(
    (best, category) =>
      best === null || category.activityCount > best.activityCount
        ? category
        : best,
    null,
  );
  const footerLabel = topCategory
    ? formatContent(content["dashboard.chart.footer.activity_type"], {
        count: formatNumber(topCategory.activityCount),
        name: typeNames.get(topCategory.id) ?? topCategory.shortName,
        unit: content["dashboard.stat.activities.unit"],
      })
    : content["dashboard.chart.footer.empty"];
  return (
    <section className="dashboard-chart-card flex h-full flex-col justify-between">
      <div
        aria-hidden="true"
        className="dashboard-chart-accent absolute inset-x-0 top-0 h-1 w-full bg-gradient-to-r from-[#1473E6] to-[#2BB3F3]"
      />
      <header className="dashboard-chart-heading flex items-start gap-2.5">
        <ChartHeadingIcon kind="activityType" />
        <div className="min-w-0">
          <h2>{content["dashboard.chart.activity_type.title"]}</h2>
          <p>{content["dashboard.chart.activity_type.subtitle"]}</p>
        </div>
      </header>
      <div className="my-auto py-2">
        <div className="dashboard-donut-layout">
          <div className="dashboard-donut-wrap">
          {total === 0 ? (
            <p className="dashboard-empty">
              {content["dashboard.chart.empty"]}
            </p>
          ) : (
            <svg
              aria-label={content["dashboard.chart.activity_type.title"]}
              className="dashboard-donut"
              role="img"
              width="100%"
              viewBox="0 0 140 140"
            >
              <circle
                cx="70"
                cy="70"
                fill="none"
                r="52"
                stroke="#edf1f6"
                strokeWidth="22"
              />
              {nonEmptyCategories.map((category, index) => {
                  const length =
                    (category.activityCount / total) * circumference;
                  const offset = nonEmptyCategories
                    .slice(0, index)
                    .reduce(
                      (consumed, previous) =>
                        consumed +
                        (previous.activityCount / total) * circumference,
                      0,
                    );
                  return (
                    <circle
                      cx="70"
                      cy="70"
                      fill="none"
                      key={category.id}
                      r="52"
                      stroke={category.color}
                      strokeDasharray={`${length} ${circumference}`}
                      strokeDashoffset={-offset}
                      strokeWidth="22"
                      transform="rotate(-90 70 70)"
                    />
                  );
                })}
              <text
                className="dashboard-donut-total font-dashboard-number"
                dominantBaseline="middle"
                fill="#263d57"
                fontSize={19}
                fontWeight={700}
                textAnchor="middle"
                x="70"
                y="65"
              >
                {formatNumber(total)}
              </text>
              <text
                className="dashboard-donut-label"
                dominantBaseline="middle"
                fill="#7c8998"
                fontSize={9}
                textAnchor="middle"
                x="70"
                y="86"
              >
                {content["dashboard.stat.activities.unit"]}
              </text>
            </svg>
          )}
        </div>
        <ul className="dashboard-donut-legend">
          {categories.map((category) => {
            const percentage =
              total === 0 ? 0 : (category.activityCount / total) * 100;
            return (
              <li key={category.id}>
                <span
                  aria-hidden="true"
                  className="dashboard-legend-dot"
                  style={{ backgroundColor: category.color }}
                />
                <span className="dashboard-legend-name">
                  {category.shortName}
                </span>
                <span>{formatDecimal(percentage)}%</span>
                <strong className="font-dashboard-number">{formatNumber(category.activityCount)}</strong>
              </li>
            );
          })}
          </ul>
        </div>
      </div>
      <ChartFooter label={footerLabel} />
    </section>
  );
}

function ParticipantTypeChart({
  content,
  data,
  options,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}) {
  const countById = new Map(
    data.participantTypeCounts.map((entry) => [
      entry.id,
      entry.activityCount,
    ]),
  );
  const categories = options.participantTypes.map((participantType) => ({
    ...participantType,
    activityCount: countById.get(participantType.id) ?? 0,
  }));
  const maxCount = Math.max(
    1,
    ...categories.map((category) => category.activityCount),
  );
  const topParticipant = categories.reduce<
    (typeof categories)[number] | null
  >(
    (best, category) =>
      category.activityCount > 0 &&
      (best === null || category.activityCount > best.activityCount)
        ? category
        : best,
    null,
  );
  const footerLabel = topParticipant
    ? formatContent(content["dashboard.chart.footer.participant_type"], {
        count: formatNumber(topParticipant.activityCount),
        name: topParticipant.name_th,
        unit: content["dashboard.stat.activities.unit"],
      })
    : content["dashboard.chart.footer.empty"];
  return (
    <section className="dashboard-chart-card flex h-full flex-col justify-between">
      <div
        aria-hidden="true"
        className="dashboard-chart-accent absolute inset-x-0 top-0 h-1 w-full bg-gradient-to-r from-[#0D9488] to-[#2DD4BF]"
      />
      <header className="dashboard-chart-heading flex items-start gap-2.5">
        <ChartHeadingIcon kind="participant" />
        <div className="min-w-0">
          <h2>{content["dashboard.chart.participant_type.title"]}</h2>
          <p>{content["dashboard.chart.participant_type.subtitle"]}</p>
        </div>
      </header>
      <div className="my-auto py-2">
        {data.current.activityCount === 0 ? (
          <p className="dashboard-empty">{content["dashboard.chart.empty"]}</p>
        ) : (
          <div className="dashboard-horizontal-chart dashboard-horizontal-chart-roomy">
            {categories.map((category) => (
              <div className="dashboard-bar-row" key={category.id}>
                <span className="dashboard-bar-label" title={category.name_th}>
                  {category.name_th}
                </span>
                <div className="dashboard-bar-track dashboard-bar-track-roomy">
                  <span
                    className="dashboard-bar dashboard-bar-teal"
                    style={{
                      width: `${(category.activityCount / maxCount) * 100}%`,
                    }}
                  />
                </div>
                <strong className="font-dashboard-number">{formatNumber(category.activityCount)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <ChartFooter label={footerLabel} tone="teal" />
    </section>
  );
}

function TrendChart({
  content,
  data,
  options,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}) {
  const baseline = 174;
  const maxHeight = 132;
  const maxActivities = Math.max(
    1,
    ...data.trends.map((quarter) => quarter.activityCount),
  );
  const maxParticipants = Math.max(
    1,
    ...data.trends.map((quarter) => quarter.participants),
  );
  const points = data.trends.map((quarter, index) => {
    const x = 70 + index * 112;
    const height =
      (quarter.activityCount / maxActivities) * maxHeight;
    const activityLabelY = baseline - height - 8;
    const y =
      baseline - (quarter.participants / maxParticipants) * maxHeight;
    return { ...quarter, x, y, activityLabelY };
  });
  const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");
  const hasData = data.trends.some(
    (quarter) => quarter.activityCount > 0 || quarter.participants > 0,
  );
  const labels = new Map(
    options.quarters.map((quarter) => [
      quarter.no,
      {
        short: formatContent(content["dashboard.quarter.name"], {
          quarter: quarter.no,
        }),
        full: quarter.label_th,
      },
    ]),
  );
  const topTrend = data.trends.reduce<
    (typeof data.trends)[number] | null
  >(
    (best, quarter) =>
      quarter.activityCount > 0 &&
      (best === null || quarter.activityCount > best.activityCount)
        ? quarter
        : best,
    null,
  );
  const footerLabel = topTrend
    ? formatContent(content["dashboard.chart.footer.trend"], {
        count: formatNumber(topTrend.activityCount),
        name:
          labels.get(topTrend.quarterNo)?.full ??
          labels.get(topTrend.quarterNo)?.short ??
          topTrend.quarterNo,
        unit: content["dashboard.stat.activities.unit"],
      })
    : content["dashboard.chart.footer.empty"];

  return (
    <section className="dashboard-chart-card flex h-full flex-col justify-between">
      <div
        aria-hidden="true"
        className="dashboard-chart-accent absolute inset-x-0 top-0 h-1 w-full bg-gradient-to-r from-[#1E40AF] to-[#60A5FA]"
      />
      <header className="dashboard-chart-heading flex items-start gap-2.5">
        <ChartHeadingIcon kind="trend" />
        <div className="min-w-0">
          <h2>{content["dashboard.chart.trend.title"]}</h2>
          <p>{content["dashboard.chart.trend.subtitle"]}</p>
        </div>
      </header>
      <div className="my-auto py-2">
        {!hasData ? (
          <p className="dashboard-empty">{content["dashboard.chart.empty"]}</p>
        ) : (
          <>
            <svg
            aria-label={content["dashboard.chart.trend.title"]}
            className="dashboard-trend-chart"
            role="img"
            width="100%"
            viewBox="0 0 500 230"
          >
            {[0, 1, 2].map((line) => (
              <line
                key={line}
                stroke="#e9eef4"
                x1="30"
                x2="475"
                y1={54 + line * 60}
                y2={54 + line * 60}
              />
            ))}
            {points.map((point) => {
              const height =
                (point.activityCount / maxActivities) * maxHeight;
              const top = baseline - height;
              const quarterLabel = labels.get(point.quarterNo);
              return (
                <g key={point.quarterNo}>
                  <title>{quarterLabel?.full}</title>
                  <rect
                    fill={
                      point.quarterNo === data.filters.quarterNo
                        ? "#1E5FAF"
                        : "#B8D0EA"
                    }
                    height={height}
                    rx="5"
                    width="40"
                    x={point.x - 20}
                    y={top}
                  />
                  <text
                    className="dashboard-chart-value"
                    fontSize={10}
                    textAnchor="middle"
                    x={point.x}
                    y={point.activityLabelY}
                  >
                    {formatNumber(point.activityCount)}
                  </text>
                  <text
                    className="dashboard-chart-axis-label"
                    fontSize={10}
                    textAnchor="middle"
                    x={point.x}
                    y="202"
                  >
                    {quarterLabel?.short ?? point.quarterNo}
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              points={linePoints}
              stroke="#17957F"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
            />
            {points.map((point) => (
              <g key={`participant-${point.quarterNo}`}>
                <circle cx={point.x} cy={point.y} fill="#17957F" r="4.5" />
                <text
                  className="dashboard-chart-value dashboard-chart-value-teal"
                  fontSize={10}
                  textAnchor="middle"
                  x={point.x}
                  y={
                    Math.abs(point.activityLabelY - (point.y - 12)) < 14
                      ? Math.min(baseline + 15, point.y + 15)
                      : Math.max(28, point.y - 12)
                  }
                >
                  {formatNumber(point.participants)}
                </text>
              </g>
            ))}
          </svg>
          <div className="dashboard-trend-legend">
            <span>
              <i className="dashboard-trend-legend-bar" />
              {content["dashboard.chart.trend.activities"]}
            </span>
            <span>
              <i className="dashboard-trend-legend-line" />
              {content["dashboard.chart.trend.participants"]}
            </span>
            </div>
          </>
        )}
      </div>
      <ChartFooter label={footerLabel} />
    </section>
  );
}

function FeaturedActivities({
  content,
  data,
  options,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}) {
  const activityTypeNames = new Map(
    options.activityTypes.map((activityType) => [
      activityType.id,
      activityType.name_th,
    ]),
  );
  return (
    <section className="dashboard-featured-section flex h-full flex-col">
      <header className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <ChartHeadingIcon kind="sparkles" />
        <h2 className="dashboard-section-title text-lg font-bold text-[#0A2667]">
          {content["dashboard.featured.title"]}
        </h2>
      </header>
      <div className="mt-4 flex-1">
      {data.featuredActivities.length === 0 ? (
        <p className="dashboard-empty dashboard-featured-empty">
          {content["dashboard.chart.empty"]}
        </p>
      ) : (
        <div className="dashboard-featured-grid">
          {data.featuredActivities.map((activity) => {
            const type = getActivityTypePresentation(
              activity.activityTypeId,
              activityTypeNames.get(activity.activityTypeId) ?? "",
            );
            return (
              <article
                className="dashboard-featured-card"
                key={activity.id}
              >
                <div className="dashboard-featured-image">
                  {activity.firstImageId ? (
                    <Image
                      alt={activity.title}
                      fill
                      sizes="(max-width: 760px) 40vw, (max-width: 1240px) 25vw, 320px"
                      src={`/api/activities/past/images/${activity.firstImageId}`}
                      unoptimized
                    />
                  ) : (
                    <div className="dashboard-image-placeholder">
                      <ImageIcon aria-hidden="true" size={26} />
                      <span>{content["dashboard.featured.no_image"]}</span>
                    </div>
                  )}
                </div>
                <div className="dashboard-featured-copy">
                  <h3 className="line-clamp-1 font-bold text-[#0A2667]">
                    {activity.title}
                  </h3>
                  <div className="dashboard-featured-tags">
                    <span
                      className="dashboard-type-tag"
                      style={{
                        backgroundColor: `${type.color}18`,
                        color: type.color,
                      }}
                    >
                      {type.shortName}
                    </span>
                    <span className="dashboard-department-tag">
                      {[activity.mainDepartment, ...activity.coOrganizers].join(
                        " + ",
                      )}
                    </span>
                  </div>
                  <p className="dashboard-featured-participants">
                    <strong>{formatNumber(activity.totalParticipants)}</strong>
                    <span>{content["dashboard.featured.people"]}</span>
                    {activity.satisfactionPercent !== null ? (
                      <span className="dashboard-featured-satisfaction">
                        {formatContent(
                          content["dashboard.featured.satisfaction"],
                          {
                            value: formatDecimal(
                              activity.satisfactionPercent,
                            ),
                          },
                        )}
                      </span>
                    ) : null}
                  </p>
                  {activity.resultSummary ? (
                    <p className="dashboard-result-summary">
                      {activity.resultSummary}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>
    </section>
  );
}

function PlannedActivities({
  content,
  data,
  options,
}: {
  content: SiteContent;
  data: AdminDashboardData;
  options: DashboardOptions;
}) {
  const period = formatFiscalQuarterMonths(data.planQuarter);
  const summary = formatContent(content["dashboard.planned.summary"], {
    count: formatNumber(data.plannedSummary.activityCount),
    confirmed: formatNumber(data.plannedSummary.confirmedCount),
    people: formatNumber(data.plannedSummary.expectedParticipants),
  });
  const activityTypeNames = new Map(
    options.activityTypes.map((activityType) => [
      activityType.id,
      activityType.name_th,
    ]),
  );

  return (
    <section className="dashboard-planned-section flex h-full flex-col">
      <header className="dashboard-planned-heading flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <ChartHeadingIcon kind="calendar" />
            <h2>
              {formatContent(content["dashboard.planned.title"], {
                range: period,
              })}
            </h2>
          </div>
          <div className="dashboard-summary-pills mt-3 flex flex-wrap gap-2">
            {summary
              .split(/\s*\/\s*/)
              .filter(Boolean)
              .map((part, index) => (
                <span
                  className="dashboard-summary-pill rounded-full border border-[#CBE4FA] bg-[#F0F7FF] px-3 py-1 text-xs font-medium text-[#0F4997]"
                  key={index}
                >
                  {part}
                </span>
              ))}
          </div>
        </div>
        <Link
          className="dashboard-planned-view-all"
          href={`/admin/activities?status=planned&fy=${data.planQuarter.fiscalYear}&quarter=${data.planQuarter.quarterNo}`}
        >
          {content["dashboard.planned.view_all"]}
        </Link>
      </header>
      <div className="mt-4 flex-1">
      {data.plannedActivities.length === 0 ? (
        <p className="dashboard-empty">
          {content["dashboard.planned.empty"]}
        </p>
      ) : (
        <div className="dashboard-planned-table-wrap">
          <table className="dashboard-planned-table">
            <thead>
              <tr>
                <th>{content["dashboard.planned.date"]}</th>
                <th>{content["dashboard.planned.activity"]}</th>
                <th>{content["dashboard.planned.department"]}</th>
                <th>{content["dashboard.planned.type"]}</th>
                <th>{content["dashboard.planned.people"]}</th>
                <th>{content["dashboard.planned.status"]}</th>
              </tr>
            </thead>
            <tbody>
              {data.plannedActivities.map((activity) => {
                const confirmed = activity.dateStatus === "confirmed";
                const type = getActivityTypePresentation(
                  activity.activityTypeId,
                  activityTypeNames.get(activity.activityTypeId) ?? "",
                );
                const date = confirmed
                  ? formatPlannedDateRange(
                      activity.expectedStart,
                      activity.expectedEnd,
                    )
                  : `${formatPlannedDateMonth(activity.expectedStart)} ${content["dashboard.planned.awaiting"]}`;
                return (
                  <tr key={activity.id}>
                    <td data-label={content["dashboard.planned.date"]}>
                      {date}
                    </td>
                    <td
                      className="dashboard-planned-title"
                      data-label={content["dashboard.planned.activity"]}
                    >
                      {activity.title}
                    </td>
                    <td data-label={content["dashboard.planned.department"]}>
                      <span className="dashboard-planned-department">
                        {activity.mainDepartment}
                      </span>
                    </td>
                    <td data-label={content["dashboard.planned.type"]}>
                      <span
                        className="dashboard-type-tag"
                        style={{
                          backgroundColor: `${type.color}18`,
                          color: type.color,
                        }}
                      >
                        {type.shortName}
                      </span>
                    </td>
                    <td data-label={content["dashboard.planned.people"]}>
                      {formatNumber(activity.expectedParticipants)}
                    </td>
                    <td data-label={content["dashboard.planned.status"]}>
                      <span
                        className={
                          confirmed
                            ? "dashboard-plan-status dashboard-plan-confirmed"
                            : "dashboard-plan-status dashboard-plan-unconfirmed"
                        }
                      >
                        {confirmed
                          ? content["dashboard.planned.confirmed"]
                          : content["dashboard.planned.unconfirmed"]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </section>
  );
}

export function AdminDashboard({
  content,
  data,
  options,
}: AdminDashboardProps) {
  const previous = data.previous;
  const previousQuarterName = previous
    ? formatContent(content["dashboard.quarter.name"], {
        quarter: data.previousQuarter.quarterNo,
      })
    : "";
  const activityDelta =
    previous && previous.activityCount > 0
      ? {
          value: data.current.activityCount - previous.activityCount,
          description: formatContent(
            content["dashboard.stat.activities.delta"],
            {
              quarter: previousQuarterName,
              count: formatNumber(previous.activityCount),
            },
          ),
          unit: "",
        }
      : undefined;
  const participantDelta =
    previous && previous.participants > 0
      ? {
          value:
            ((data.current.participants - previous.participants) /
              previous.participants) *
            100,
          description: formatContent(
            content["dashboard.stat.participants.delta"],
            {
              quarter: previousQuarterName,
              count: formatNumber(previous.participants),
            },
          ),
          percentage: true,
        }
      : undefined;
  const currentSatisfaction = data.current.satisfactionAverage;
  const satisfactionDelta =
    previous?.satisfactionAverage !== null &&
    previous?.satisfactionAverage !== undefined &&
    currentSatisfaction !== null
      ? {
          value:
            currentSatisfaction - previous.satisfactionAverage,
          description: formatContent(
            content["dashboard.stat.satisfaction.delta"],
            {
              quarter: previousQuarterName,
              count: formatNumber(previous.satisfactionCount),
            },
          ),
          unit: ` ${content["dashboard.stat.satisfaction.points"]}`,
          decimal: true,
        }
      : undefined;
  const description = formatContent(content["dashboard.description"], {
    pastQuarter: getPeriodLabel(
      content,
      data.filters.fiscalYear,
      data.filters.quarterNo,
    ),
    planQuarter: getPeriodLabel(
      content,
      data.planQuarter.fiscalYear,
      data.planQuarter.quarterNo,
    ),
  });
  const satisfactionSupportingText = formatContent(
    content["dashboard.stat.satisfaction.evaluated"],
    {
      count: formatNumber(data.current.satisfactionCount),
      total: formatNumber(data.current.activityCount),
    },
  );

  return (
    <DashboardCaptureProvider>
      <section className="dashboard-intro-card">
        <div className="dashboard-intro-copy">
          <h1>{content["dashboard.title"]}</h1>
          <p>{description}</p>
        </div>
        <DashboardExportButton content={content} filters={data.filters} />
        <DepartmentStatus content={content} data={data} options={options} />
        <DashboardFilters content={content} data={data} options={options} />
      </section>

      <div className="dashboard-stat-grid grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          delta={activityDelta}
          title={content["dashboard.stat.activities.title"]}
          unit={content["dashboard.stat.activities.unit"]}
          value={formatNumber(data.current.activityCount)}
          variant="primary"
        />
        <StatCard
          delta={participantDelta}
          title={content["dashboard.stat.participants.title"]}
          unit={content["dashboard.stat.participants.unit"]}
          value={formatNumber(data.current.participants)}
          variant="secondary"
        />
        <StatCard
          delta={satisfactionDelta}
          supportingText={satisfactionSupportingText}
          title={content["dashboard.stat.satisfaction.title"]}
          value={
            currentSatisfaction === null
              ? "–"
              : formatDecimal(currentSatisfaction)
          }
          unit={currentSatisfaction === null ? undefined : "%"}
          variant="quality"
        />
      </div>

      {data.current.activityCount === 0 && data.plannedSummary.activityCount === 0 ? (
        <div className="dashboard-no-results" role="status">
          <p>{content["dashboard.filter.no_results"]}</p>
          <ClearFiltersButton href="/admin/dashboard" label={content["dashboard.filter.clear"]} />
        </div>
      ) : null}

      {data.current.activityCount === 0 && data.plannedSummary.activityCount === 0 ? (
        <div className="dashboard-chart-grid dashboard-trend-only">
          {data.trends.some((quarter) => quarter.activityCount > 0 || quarter.participants > 0)
            ? <TrendChart content={content} data={data} options={options} />
            : null}
        </div>
      ) : (
        <>
          <div className="dashboard-chart-grid">
            <DepartmentChart
              content={content}
              data={data}
              selectedDepartment={data.filters.departmentCode}
            />
            <ActivityTypeChart content={content} data={data} options={options} />
            <ParticipantTypeChart content={content} data={data} options={options} />
            <TrendChart content={content} data={data} options={options} />
          </div>
          <div className="dashboard-lower-grid">
            <FeaturedActivities content={content} data={data} options={options} />
            <PlannedActivities content={content} data={data} options={options} />
          </div>
        </>
      )}

      <footer className="dashboard-source">{content["dashboard.source"]}</footer>
    </DashboardCaptureProvider>
  );
}
