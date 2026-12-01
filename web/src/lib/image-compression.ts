import {
  ACTIVITY_IMAGE_JPEG_QUALITY,
  MAX_ACTIVITY_IMAGE_DIMENSION,
} from "@/lib/image-upload-policy";

const JPEG_QUALITIES = [ACTIVITY_IMAGE_JPEG_QUALITY, 0.72, 0.64, 0.56, 0.48];

function loadImage(file: File): Promise<{ image: HTMLImageElement; objectUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image"));
    };
    image.src = objectUrl;
  });
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode image"));
    }, "image/jpeg", quality);
  });
}

export async function compressActivityImage(
  file: File,
  targetBytes: number,
): Promise<File> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") {
    throw new TypeError("Unsupported image type");
  }
  if (!Number.isSafeInteger(targetBytes) || targetBytes < 1) {
    throw new RangeError("Invalid image size limit");
  }

  const { image, objectUrl } = await loadImage(file);
  try {
    const largestDimension = Math.max(image.naturalWidth, image.naturalHeight);
    if (largestDimension === 0) throw new Error("Invalid image dimensions");

    const initialScale = Math.min(1, MAX_ACTIVITY_IMAGE_DIMENSION / largestDimension);
    let width = Math.max(1, Math.round(image.naturalWidth * initialScale));
    let height = Math.max(1, Math.round(image.naturalHeight * initialScale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image canvas is unavailable");

    for (let resizeAttempt = 0; resizeAttempt < 7; resizeAttempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);

      for (const quality of JPEG_QUALITIES) {
        const blob = await canvasBlob(canvas, quality);
        if (blob.size <= targetBytes) {
          const baseName = file.name.replace(/\.[^.]+$/, "") || "activity-image";
          return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
        }
      }

      width = Math.max(1, Math.floor(width * 0.82));
      height = Math.max(1, Math.floor(height * 0.82));
    }

    throw new RangeError("Compressed image exceeds the upload limit");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
