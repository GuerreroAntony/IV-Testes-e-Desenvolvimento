import { useState, useEffect, useMemo } from "react";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface BirthdayDatePickerProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  minYear?: number;
  maxYear?: number;
}

const MONTHS_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export const BirthdayDatePicker = ({
  value,
  onChange,
  minYear = 1950,
  maxYear = new Date().getFullYear(),
}: BirthdayDatePickerProps) => {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const months = isPtBr ? MONTHS_PT : MONTHS_EN;

  const [selectedYear, setSelectedYear] = useState<number | null>(value?.getFullYear() || null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(value?.getMonth() ?? null);
  const [selectedDay, setSelectedDay] = useState<number | null>(value?.getDate() || null);

  // Generate year options (descending order for easier selection)
  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      years.push(y);
    }
    return years;
  }, [minYear, maxYear]);

  // Calculate days in the selected month
  const daysInMonth = useMemo(() => {
    if (selectedYear === null || selectedMonth === null) return 31;
    return new Date(selectedYear, selectedMonth + 1, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Generate day grid
  const dayOptions = useMemo(() => {
    const days: number[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      days.push(d);
    }
    return days;
  }, [daysInMonth]);

  // Sync internal state when external value changes
  useEffect(() => {
    if (value) {
      setSelectedYear(value.getFullYear());
      setSelectedMonth(value.getMonth());
      setSelectedDay(value.getDate());
    }
  }, [value]);

  // Update parent when all values are selected
  useEffect(() => {
    if (selectedYear !== null && selectedMonth !== null && selectedDay !== null) {
      // Validate day for the month
      const maxDays = new Date(selectedYear, selectedMonth + 1, 0).getDate();
      const validDay = Math.min(selectedDay, maxDays);
      
      const newDate = new Date(selectedYear, selectedMonth, validDay);
      onChange(newDate);
    }
  }, [selectedYear, selectedMonth, selectedDay, onChange]);

  // Format the selected date for display
  const formattedDate = useMemo(() => {
    if (selectedYear === null || selectedMonth === null || selectedDay === null) {
      return null;
    }
    
    if (isPtBr) {
      return `${selectedDay} de ${months[selectedMonth].toLowerCase()} de ${selectedYear}`;
    } else {
      return `${months[selectedMonth]} ${selectedDay}, ${selectedYear}`;
    }
  }, [selectedYear, selectedMonth, selectedDay, months, isPtBr]);

  return (
    <div className="space-y-4">
      {/* Month and Year Selectors */}
      <div className="grid grid-cols-2 gap-3">
        {/* Month Selector */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">
            {t("admin.month", language)}
          </Label>
          <Select
            value={selectedMonth !== null ? selectedMonth.toString() : undefined}
            onValueChange={(val) => setSelectedMonth(parseInt(val))}
          >
            <SelectTrigger className="w-full bg-background">
              <SelectValue placeholder={t("admin.select_month", language)} />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50 max-h-60">
              {months.map((month, index) => (
                <SelectItem key={index} value={index.toString()}>
                  {month}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Year Selector */}
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">
            {t("admin.year", language)}
          </Label>
          <Select
            value={selectedYear !== null ? selectedYear.toString() : undefined}
            onValueChange={(val) => setSelectedYear(parseInt(val))}
          >
            <SelectTrigger className="w-full bg-background">
              <SelectValue placeholder={t("admin.select_year", language)} />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50 max-h-60">
              {yearOptions.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Day Grid */}
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">
          {t("admin.day", language)}
        </Label>
        <div className="grid grid-cols-7 gap-1 p-2 border rounded-lg bg-muted/30">
          {dayOptions.map((day) => (
            <Button
              key={day}
              type="button"
              variant={selectedDay === day ? "default" : "ghost"}
              size="sm"
              className={cn(
                "h-8 w-8 p-0 text-sm",
                selectedDay === day && "bg-primary text-primary-foreground"
              )}
              onClick={() => setSelectedDay(day)}
            >
              {day}
            </Button>
          ))}
        </div>
      </div>

      {/* Formatted Date Display */}
      {formattedDate && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 border border-primary/20">
          <CalendarIcon className="h-4 w-4 text-primary" />
          <span className="font-medium text-primary">{formattedDate}</span>
        </div>
      )}
    </div>
  );
};
