/**
 * Robust file download utility that handles CORS restrictions.
 * Uses fetch + blob for direct download. Falls back to proxy via anchor tag.
 */
export async function downloadFile(url: string, filename: string): Promise<void> {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    triggerBlobDownload(blob, filename);
  } catch {
    // CORS or network error — try no-cors approach via anchor with blob workaround
    try {
      // For same-origin Supabase storage URLs, retry without explicit mode
      const response = await fetch(url);
      if (!response.ok) throw new Error('retry failed');
      const blob = await response.blob();
      triggerBlobDownload(blob, filename);
    } catch {
      // Ultimate fallback: create a hidden anchor with download attribute
      // This works for same-origin and some cross-origin URLs
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}
