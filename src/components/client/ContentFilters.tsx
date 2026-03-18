import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Filter, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format, subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";

export type ContentFormat = 'all' | 'post_1_1' | 'feed_4_5' | 'story_9_16' | 'video';
export type DatePreset = 'all' | 'last_7_days' | 'last_30_days' | 'this_month' | 'last_month' | 'custom';

interface ContentFiltersProps {
  selectedFormat: ContentFormat;
  onFormatChange: (format: ContentFormat) => void;
  datePreset: DatePreset;
  onDatePresetChange: (preset: DatePreset) => void;
  customDateRange: { start: Date | null; end: Date | null };
  onCustomDateChange: (range: { start: Date | null; end: Date | null }) => void;
  showClear?: boolean;
}

const formatLabels: Record<ContentFormat, string> = {
  all: 'Todos',
  post_1_1: 'Post 1:1',
  feed_4_5: 'Feed 4:5',
  story_9_16: 'Story 9:16',
  video: 'Vídeo',
};

const datePresetLabels: Record<DatePreset, string> = {
  all: 'Todas as datas',
  last_7_days: 'Últimos 7 dias',
  last_30_days: 'Últimos 30 dias',
  this_month: 'Este mês',
  last_month: 'Mês passado',
  custom: 'Personalizado',
};

export function ContentFilters({
  selectedFormat,
  onFormatChange,
  datePreset,
  onDatePresetChange,
  customDateRange,
  onCustomDateChange,
  showClear = true,
}: ContentFiltersProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);

  const hasActiveFilters = selectedFormat !== 'all' || datePreset !== 'all';

  const clearFilters = () => {
    onFormatChange('all');
    onDatePresetChange('all');
    onCustomDateChange({ start: null, end: null });
  };

  const handleDatePresetChange = (preset: DatePreset) => {
    onDatePresetChange(preset);
    if (preset !== 'custom') {
      onCustomDateChange({ start: null, end: null });
    }
  };

  const getDateRangeLabel = () => {
    if (datePreset === 'custom' && customDateRange.start && customDateRange.end) {
      return `${format(customDateRange.start, 'dd/MM')} - ${format(customDateRange.end, 'dd/MM')}`;
    }
    return datePresetLabels[datePreset];
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Filter className="h-4 w-4 text-muted-foreground" />
      
      {/* Format Filter */}
      <div className="flex flex-wrap gap-1">
        {(Object.keys(formatLabels) as ContentFormat[]).map((fmt) => (
          <Badge
            key={fmt}
            variant={selectedFormat === fmt ? "default" : "outline"}
            className="cursor-pointer hover:bg-primary/80 transition-colors"
            onClick={() => onFormatChange(fmt)}
          >
            {formatLabels[fmt]}
          </Badge>
        ))}
      </div>

      <div className="h-4 w-px bg-border mx-2" />

      {/* Date Filter */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-7">
            <Calendar className="h-3 w-3 mr-1" />
            {getDateRangeLabel()}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3" align="start">
          <div className="space-y-2">
            {(Object.keys(datePresetLabels) as DatePreset[]).filter(p => p !== 'custom').map((preset) => (
              <Button
                key={preset}
                variant={datePreset === preset ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
                onClick={() => handleDatePresetChange(preset)}
              >
                {datePresetLabels[preset]}
              </Button>
            ))}
            
            <div className="pt-2 border-t">
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant={datePreset === 'custom' ? "default" : "ghost"}
                    size="sm"
                    className="w-full justify-start"
                  >
                    <Calendar className="h-3 w-3 mr-2" />
                    Personalizado
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="range"
                    selected={{
                      from: customDateRange.start || undefined,
                      to: customDateRange.end || undefined,
                    }}
                    onSelect={(range) => {
                      onCustomDateChange({
                        start: range?.from || null,
                        end: range?.to || null,
                      });
                      if (range?.from && range?.to) {
                        onDatePresetChange('custom');
                        setCalendarOpen(false);
                      }
                    }}
                    locale={ptBR}
                    numberOfMonths={1}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Clear Filters */}
      {showClear && hasActiveFilters && (
        <Button 
          variant="ghost" 
          size="sm" 
          className="h-7 text-muted-foreground"
          onClick={clearFilters}
        >
          <X className="h-3 w-3 mr-1" />
          Limpar
        </Button>
      )}
    </div>
  );
}

// Helper function to get date range from preset
export function getDateRangeFromPreset(
  preset: DatePreset, 
  customRange: { start: Date | null; end: Date | null }
): { start: Date | null; end: Date | null } {
  const now = new Date();
  
  switch (preset) {
    case 'last_7_days':
      return { start: subDays(now, 7), end: now };
    case 'last_30_days':
      return { start: subDays(now, 30), end: now };
    case 'this_month':
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case 'last_month':
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    case 'custom':
      return customRange;
    default:
      return { start: null, end: null };
  }
}

// Helper function to match format filter
export function matchesFormatFilter(item: any, filter: ContentFormat): boolean {
  if (filter === 'all') return true;
  
  const format = item.format || '';
  const type = item.type || '';
  const hasVideo = item.video_status === 'Ready' || type === 'VideoShort';
  
  switch (filter) {
    case 'video':
      return hasVideo || type === 'VideoShort';
    case 'post_1_1':
      return format.includes('1:1') || format.includes('1_1') || format === 'StaticPhoto';
    case 'feed_4_5':
      return format.includes('4:5') || format.includes('4_5') || format === 'SelfiePhoto';
    case 'story_9_16':
      return format.includes('9:16') || format.includes('9_16') || format === 'Story' || type === 'Story';
    default:
      return true;
  }
}

// Helper function to match date filter
export function matchesDateFilter(
  createdAt: string, 
  dateRange: { start: Date | null; end: Date | null }
): boolean {
  if (!dateRange.start && !dateRange.end) return true;
  
  const itemDate = new Date(createdAt);
  
  if (dateRange.start && itemDate < dateRange.start) return false;
  if (dateRange.end) {
    const endOfDay = new Date(dateRange.end);
    endOfDay.setHours(23, 59, 59, 999);
    if (itemDate > endOfDay) return false;
  }
  
  return true;
}
