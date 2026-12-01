const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#e8f1fb"/>
  <path d="M260 225h120l-40-52-28 35-20-24z" fill="#0a5db5" opacity=".55"/>
  <circle cx="365" cy="130" r="18" fill="#0a5db5" opacity=".55"/>
</svg>`;

export const ACTIVITY_IMAGE_PLACEHOLDER = new TextEncoder().encode(PLACEHOLDER_SVG);
