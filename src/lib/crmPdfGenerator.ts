import type { CrmQuote } from "@/hooks/useCrmQuotes";
import type { CrmLead } from "@/hooks/useCrmLeads";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * Generates a single-page PDF by capturing the full QuoteImageCard from DOM.
 * If card is taller than A4, scales down to fit on one page.
 */
export async function generateQuotePdf(quote: CrmQuote, lead: CrmLead) {
  const fileName = `Proposta_${(lead.company_name || lead.full_name).replace(/\s+/g, '_')}_v${quote.version}.pdf`;

  const cardElement = document.querySelector(`[data-quote-id="${quote.id}"]`) as HTMLElement | null;

  if (!cardElement) {
    if (quote.ai_quote_image_url) {
      try {
        const response = await fetch(quote.ai_quote_image_url, { mode: 'cors' });
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName.replace('.pdf', '.png');
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        window.open(quote.ai_quote_image_url, '_blank');
      }
    }
    return;
  }

  // Remove line-clamp for full text capture
  const clampElements = cardElement.querySelectorAll('[class*="line-clamp"]');
  clampElements.forEach(el => {
    (el as HTMLElement).style.setProperty('-webkit-line-clamp', 'unset', 'important');
    (el as HTMLElement).style.setProperty('overflow', 'visible', 'important');
  });

  try {
    const canvas = await html2canvas(cardElement, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#0a0f1c',
      width: cardElement.scrollWidth,
      height: cardElement.scrollHeight,
      scrollX: 0,
      scrollY: -window.scrollY,
    });

    const imgData = canvas.toDataURL('image/png');
    const pageW = 210;
    const pageH = 297;
    const margin = 8;
    const contentW = pageW - margin * 2;
    const contentH = pageH - margin * 2;

    // Scale to fit width
    const imgHeightAtWidth = (canvas.height * contentW) / canvas.width;

    let drawW = contentW;
    let drawH = imgHeightAtWidth;

    // If taller than one page, scale down to fit height instead
    if (drawH > contentH) {
      drawH = contentH;
      drawW = (canvas.width * contentH) / canvas.height;
    }

    const xOffset = (pageW - drawW) / 2;
    const yOffset = (pageH - drawH) / 2;

    const pdf = new jsPDF('p', 'mm', 'a4');
    pdf.setFillColor(10, 15, 28);
    pdf.rect(0, 0, pageW, pageH, 'F');
    pdf.addImage(imgData, 'PNG', xOffset, yOffset, drawW, drawH);
    pdf.save(fileName);
  } finally {
    clampElements.forEach(el => {
      (el as HTMLElement).style.removeProperty('-webkit-line-clamp');
      (el as HTMLElement).style.removeProperty('overflow');
    });
  }
}
