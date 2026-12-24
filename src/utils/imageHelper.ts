export interface CompressedImage {
  base64: string;
  mimeType: string;
  dataUrl: string;
}

/**
 * Resizes large phone camera photos client-side (max 1600px side) so handwritten
 * register pages stay crisp for OCR while uploading quickly over mobile networks.
 */
export function compressImageFile(file: File, maxDimension = 1600, quality = 0.84): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid image file data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode this image format. Try JPG or PNG.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not prepare image preview.'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve({
          base64,
          mimeType: 'image/jpeg',
          dataUrl,
        });
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
