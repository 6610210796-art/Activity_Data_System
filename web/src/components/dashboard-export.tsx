"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
} from "lucide-react";
import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";
import type { DashboardFilters } from "@/lib/admin-dashboard-data";
import type { SiteContent } from "@/lib/content";

type ExportFormat = "excel" | "pdf" | "jpg";

const CAPTURE_PIXEL_RATIO = 2;
const PAD_X = 64 * CAPTURE_PIXEL_RATIO;
const PAD_Y = 48 * CAPTURE_PIXEL_RATIO;
const PADDING_COLOR = "#EFF6FF";
const JPEG_QUALITY = 0.95;

interface PaddedImage {
  dataUrl: string;
  width: number;
  height: number;
}

interface CaptureContextValue {
  captureRef: RefObject<HTMLDivElement | null>;
}

const DashboardCaptureContext = createContext<CaptureContextValue | null>(null);

export function DashboardCaptureProvider({ children }: { children: ReactNode }) {
  const captureRef = useRef<HTMLDivElement>(null);

  return (
    <DashboardCaptureContext.Provider value={{ captureRef }}>
      <div className="admin-dashboard-page" ref={captureRef}>
        {children}
      </div>
    </DashboardCaptureContext.Provider>
  );
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function saveDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image load failed"));
    image.src = src;
  });
}

async function createPaddedDashboardImage(dataUrl: string): Promise<PaddedImage> {
  const image = await loadImage(dataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth + PAD_X * 2;
  canvas.height = image.naturalHeight + PAD_Y * 2;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("canvas 2d context is unavailable");
  }

  context.fillStyle = PADDING_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, PAD_X, PAD_Y);

  return {
    dataUrl: canvas.toDataURL("image/jpeg", JPEG_QUALITY),
    width: canvas.width,
    height: canvas.height,
  };
}

export function DashboardExportButton({
  content,
  filters,
}: {
  content: SiteContent;
  filters: DashboardFilters;
}) {
  const context = useContext(DashboardCaptureContext);
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  if (!context) {
    throw new Error("DashboardExportButton must be used inside DashboardCaptureProvider");
  }

  const captureRef = context.captureRef;
  const baseName = `dashboard-report-${filters.fiscalYear}-Q${filters.quarterNo}`;

  async function captureDashboard(): Promise<string> {
    const node = captureRef.current;
    if (!node) {
      throw new Error("dashboard capture area is unavailable");
    }

    return toJpeg(node, {
      backgroundColor: PADDING_COLOR,
      pixelRatio: CAPTURE_PIXEL_RATIO,
      quality: JPEG_QUALITY,
      cacheBust: true,
      skipAutoScale: true,
      filter: (element) =>
        !(element instanceof HTMLElement && element.closest(".dashboard-export")),
    });
  }

  async function runExport(format: ExportFormat): Promise<void> {
    if (exporting) return;
    setOpen(false);
    setError("");
    setExporting(true);

    try {
      if (format === "excel") {
        const params = new URLSearchParams();
        params.set("fiscal_year", String(filters.fiscalYear));
        params.set("quarter", String(filters.quarterNo));
        if (filters.departmentCode) {
          params.set("department", filters.departmentCode);
        }
        if (filters.activityTypeId !== null) {
          params.set("activity_type", String(filters.activityTypeId));
        }

        const response = await fetch(`/api/admin/dashboard/export?${params.toString()}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(`dashboard export failed: ${response.status}`);
        }
        saveBlob(await response.blob(), `${baseName}.xlsx`);
        return;
      }

      const capturedImage = await captureDashboard();
      const paddedImage = await createPaddedDashboardImage(capturedImage);

      if (format === "jpg") {
        saveDataUrl(paddedImage.dataUrl, `${baseName}.jpg`);
        return;
      }

      const pdf = new jsPDF({
        orientation: paddedImage.width >= paddedImage.height ? "landscape" : "portrait",
        unit: "px",
        format: [paddedImage.width, paddedImage.height],
        compress: true,
      });
      pdf.addImage(
        paddedImage.dataUrl,
        "JPEG",
        0,
        0,
        paddedImage.width,
        paddedImage.height,
        undefined,
        "FAST",
      );
      pdf.save(`${baseName}.pdf`);
    } catch (exportError) {
      console.error("Dashboard export failed", exportError);
      setError(content["dashboard.export.error"]);
    } finally {
      setExporting(false);
    }
  }

  const menuItems = [
    {
      format: "excel" as const,
      label: content["dashboard.export.excel"],
      Icon: FileSpreadsheet,
      iconClass: "dashboard-export-icon-excel",
    },
    {
      format: "pdf" as const,
      label: content["dashboard.export.pdf"],
      Icon: FileText,
      iconClass: "dashboard-export-icon-pdf",
    },
    {
      format: "jpg" as const,
      label: content["dashboard.export.jpg"],
      Icon: ImageIcon,
      iconClass: "dashboard-export-icon-jpg",
    },
  ];

  return (
    <div className="dashboard-export" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={content["dashboard.export.open"]}
        className="dashboard-export-button"
        disabled={exporting}
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        {exporting ? (
          <LoaderCircle aria-hidden="true" className="dashboard-export-spinner" size={16} />
        ) : (
          <Download aria-hidden="true" size={16} />
        )}
        <span>{exporting ? content["dashboard.exporting"] : content["dashboard.export"]}</span>
        <ChevronDown
          aria-hidden="true"
          className={`dashboard-export-chevron${open ? " is-open" : ""}`}
          size={15}
        />
      </button>

      {error ? <p className="dashboard-export-error" role="alert">{error}</p> : null}

      {open && !exporting ? (
        <div className="dashboard-export-menu" role="menu">
          {menuItems.map(({ format, label, Icon, iconClass }) => (
            <button
              className="dashboard-export-menu-item"
              key={format}
              onClick={() => runExport(format)}
              role="menuitem"
              type="button"
            >
              <Icon aria-hidden="true" className={iconClass} size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
