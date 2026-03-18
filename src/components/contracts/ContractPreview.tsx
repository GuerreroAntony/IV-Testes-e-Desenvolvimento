import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText } from "lucide-react";

interface ContractPreviewProps {
  markdown: string;
}

// Simple markdown-to-html renderer for contract display
function renderMarkdown(md: string): string {
  let html = md
    // Headers
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-6 mb-3 border-b pb-1">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-4">$1</h1>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Tables
    .replace(/^\|(.+)\|$/gm, (match) => {
      const cells = match.split('|').filter(Boolean).map(c => c.trim());
      const isHeader = cells.every(c => /^-+$/.test(c));
      if (isHeader) return '';
      const tag = 'td';
      return `<tr>${cells.map(c => `<${tag} class="border px-3 py-1.5 text-sm">${c}</${tag}>`).join('')}</tr>`;
    })
    // HR
    .replace(/^---$/gm, '<hr class="my-4 border-border" />')
    // Line breaks
    .replace(/\n\n/g, '</p><p class="mb-2">')
    .replace(/\n/g, '<br />');

  // Wrap in paragraph
  html = `<p class="mb-2">${html}</p>`;

  // Wrap table rows
  html = html.replace(/(<tr>.*?<\/tr>(\s*<tr>.*?<\/tr>)*)/gs, 
    '<table class="w-full border-collapse my-4">$1</table>');

  // Checkmarks
  html = html.replace(/✅/g, '<span class="text-green-600">✅</span>');

  return html;
}

export function ContractPreview({ markdown }: ContractPreviewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Pré-visualização do Contrato
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[500px] rounded-lg border bg-card p-6">
          <div
            className="prose prose-sm dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(markdown) }}
          />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
