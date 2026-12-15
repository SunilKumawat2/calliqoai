import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { 
  Loader2, Search, LayoutGrid, List, Users, Phone, Star, Calendar, 
  FileText, ArrowRightLeft, PhoneForwarded, Play, Pause, ChevronDown, ChevronLeft, ChevronRight,
  MoreHorizontal, RefreshCw, Download, Plus, MessageSquare, CheckCircle2,
  TrendingUp, TrendingDown, Minus, Clock, Flame, UserX, PhoneMissed,
  ClipboardCheck, UserCheck, ArrowDownUp, PhoneCall, Zap, Palette, Check,
  History, Tag, Trash2, BarChart3, Square, CheckSquare, X, Megaphone, PhoneIncoming,
  GripVertical, Settings, EyeOff, Eye, FileSpreadsheet, ExternalLink, CalendarDays, Bell, Sparkles, Headset, Clapperboard, ShieldCheck
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CRMIntegrationsDashboard } from "@/components/crm/CRMIntegrationsDashboard";
import { SalesTeamSiteVisits } from "@/components/crm/SalesTeamSiteVisits";
import { SourceToSaleFunnel } from "@/components/crm/SourceToSaleFunnel";
import { WeeklyOwnerBriefPanel } from "@/components/crm/WeeklyOwnerBriefPanel";
import { WhatsAppAiBotPanel } from "@/components/crm/WhatsAppAiBotPanel";
import { CRMWhiteLabelSettings } from "@/components/crm/CRMWhiteLabelSettings";
import { SupportTicketsPanel } from "@/components/crm/SupportTicketsPanel";
import { MarketingAdsPanel } from "@/components/crm/MarketingAdsPanel";
import { ComplianceDndPanel } from "@/components/crm/ComplianceDndPanel";
import { AuthStorage } from "@/lib/auth-storage";
import { motion, AnimatePresence } from "framer-motion";


interface Lead {
  id: string;
  userId: string;
  sourceType: string;
  campaignId: string | null;
  incomingConnectionId: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string;
  email: string | null;
  stage: string;
  stageId: string | null;
  leadScore: number | null;
  aiSummary: string | null;
  aiCategory: string | null;
  sentiment: string | null;
  hasAppointment: boolean;
  hasFormSubmission: boolean;
  hasTransfer: boolean;
  hasCallback: boolean;
  appointmentDate?: string | null;
  appointmentDetails?: Record<string, any> | null;
  customFields?: Record<string, any> | null;
  transcript: string | null;
  recordingUrl: string | null;
  tags: string[] | null;
  notesCount?: number;
  googleSheetId?: string | null;
  googleSheetRowIndex?: number | null;
  externalLeadId?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface GoogleSheetsSyncConfig {
  id: string;
  userId: string;
  campaignId?: string | null;
  spreadsheetId: string;
  spreadsheetName?: string | null;
  sheetTabName?: string | null;
  syncDirection?: string;
  autoSync?: boolean;
}

interface LeadSheetInfo {
  spreadsheetId: string;
  spreadsheetName: string;
  sheetTabName?: string;
  rowIndex?: number | null;
  url: string;
}

interface LeadAppointmentInfo {
  id?: string;
  appointmentDate: string;
  appointmentTime?: string | null;
  serviceName?: string | null;
  status?: string;
  googleCalendarEventId?: string | null;
  calendarUrl: string;
  eventUrl?: string | null;
}

function buildGoogleCalendarUrls(
  dateStr?: string | null,
  eventId?: string | null,
  calendarEmail?: string | null
): { calendarUrl: string; eventUrl: string | null } {
  const authSuffix =
    calendarEmail && calendarEmail !== "primary"
      ? `?authuser=${encodeURIComponent(calendarEmail)}`
      : "";

  let calendarUrl = `https://calendar.google.com/calendar/r${authSuffix}`;
  if (dateStr) {
    const cleanDate = String(dateStr).split("T")[0];
    const parts = cleanDate.split("-");
    if (parts.length === 3 && /^\d{4}$/.test(parts[0])) {
      const y = Number(parts[0]);
      const m = Number(parts[1]);
      const d = Number(parts[2]);
      if (y && m && d) {
        calendarUrl = `https://calendar.google.com/calendar/r/day/${y}/${m}/${d}${authSuffix}`;
      }
    } else {
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) {
        calendarUrl = `https://calendar.google.com/calendar/r/day/${parsed.getFullYear()}/${parsed.getMonth() + 1}/${parsed.getDate()}${authSuffix}`;
      }
    }
  }

  let eventUrl: string | null = null;
  if (eventId) {
    try {
      const eid = btoa(`${eventId} ${calendarEmail || "primary"}`).replace(/=/g, "");
      eventUrl = `https://www.google.com/calendar/event?eid=${eid}${
        calendarEmail && calendarEmail !== "primary"
          ? `&authuser=${encodeURIComponent(calendarEmail)}`
          : ""
      }`;
    } catch {
      eventUrl = null;
    }
  }

  return { calendarUrl, eventUrl };
}

interface LeadNote {
  id: string;
  leadId: string;
  userId: string;
  content: string;
  createdAt: string;
}

interface LeadActivity {
  id: string;
  leadId: string;
  userId: string;
  activityType: string;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface CRMAnalytics {
  totalLeads: number;
  leadsByStage: { stage: string; count: number }[];
  leadsByCategory: { category: string; count: number }[];
  leadsBySource: { sourceType: string; count: number }[];
  leadsByDate: { date: string; count: number }[];
  conversionRates: { fromStage: string; toStage: string; rate: number }[];
  avgLeadScore: number;
  sentimentBreakdown: { sentiment: string; count: number }[];
}

interface LeadStage {
  id: string;
  name: string;
  color: string;
  order: number;
  isDefault: boolean;
  isCustom: boolean;
}

interface Campaign {
  id: string;
  name: string;
}

interface IncomingConnection {
  id: string;
  agentId: string;
  phoneNumberId: string;
}

// AI Lead Categories - only show qualified prospects
const AI_CATEGORIES = [
  { id: 'appointment_booked', label: 'Appointment Booked', color: '#10B981', icon: Calendar },
  { id: 'form_submitted', label: 'Form Submitted', color: '#3B82F6', icon: ClipboardCheck },
  { id: 'call_transfer', label: 'Call Transfer', color: '#8B5CF6', icon: PhoneForwarded },
  { id: 'need_follow_up', label: 'Need Follow Up', color: '#F97316', icon: Clock },
  { id: 'hot', label: 'Hot Lead', color: '#EF4444', icon: Flame },
  { id: 'warm', label: 'Warm Lead', color: '#F59E0B', icon: TrendingUp },
] as const;

type AICategory = typeof AI_CATEGORIES[number]['id'];

interface CategoryCounts {
  counts: Record<AICategory, number>;
  total: number;
  categories: Array<{ id: AICategory; label: string; color: string; count: number }>;
}

interface PaginatedLeadsResponse {
  leads: Lead[];
  total: number;
  hasMore: boolean;
}

interface AIKanbanResponse {
  categories: Array<{ id: AICategory; label: string; color: string; total: number }>;
  columns: Record<AICategory, { leads: Lead[]; total: number; hasMore: boolean }>;
}

interface CrmCategoryPreferences {
  id: string;
  userId: string;
  columnOrder: string[];
  colorOverrides: Record<string, string>;
  columnSortPreferences: Record<string, 'newest' | 'oldest' | 'score-high' | 'score-low'>;
  hideLeadsWithoutPhone: boolean;
  categoryPipelineMappings: Record<string, string>;
  hotScoreThreshold: number;
  warmScoreThreshold: number;
  hiddenCategories: string[];
}

const COLOR_PRESETS = [
  { name: "Emerald", hex: "#10B981", gradient: "from-emerald-500 to-emerald-600" },
  { name: "Orange", hex: "#F97316", gradient: "from-orange-500 to-red-500" },
  { name: "Blue", hex: "#3B82F6", gradient: "from-blue-500 to-blue-600" },
  { name: "Purple", hex: "#8B5CF6", gradient: "from-purple-500 to-purple-600" },
  { name: "Amber", hex: "#F59E0B", gradient: "from-amber-500 to-amber-600" },
  { name: "Rose", hex: "#F43F5E", gradient: "from-rose-500 to-rose-600" },
  { name: "Slate", hex: "#64748B", gradient: "from-slate-500 to-slate-600" },
  { name: "Teal", hex: "#14B8A6", gradient: "from-brand to-brand/90" },
  { name: "Indigo", hex: "#6366F1", gradient: "from-indigo-500 to-indigo-600" },
  { name: "Pink", hex: "#EC4899", gradient: "from-pink-500 to-pink-600" },
  { name: "Cyan", hex: "#06B6D4", gradient: "from-cyan-500 to-cyan-600" },
  { name: "Lime", hex: "#84CC16", gradient: "from-lime-500 to-lime-600" },
];

const stageThemes: Record<string, { 
  accent: string;
  accentBorder: string;
  headerGradient: string;
  icon: typeof Flame;
  badgeBg: string;
}> = {
  "new": { 
    accent: "text-emerald-600 dark:text-emerald-400",
    accentBorder: "border-l-emerald-500",
    headerGradient: "bg-gradient-to-r from-emerald-500 to-emerald-600",
    icon: UserCheck,
    badgeBg: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
  },
  "hot": { 
    accent: "text-orange-600 dark:text-orange-400",
    accentBorder: "border-l-orange-500",
    headerGradient: "bg-gradient-to-r from-orange-500 to-red-500",
    icon: Flame,
    badgeBg: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300"
  },
  "appointment": { 
    accent: "text-blue-600 dark:text-blue-400",
    accentBorder: "border-l-blue-500",
    headerGradient: "bg-gradient-to-r from-blue-500 to-blue-600",
    icon: Calendar,
    badgeBg: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
  },
  "form_submitted": { 
    accent: "text-purple-600 dark:text-purple-400",
    accentBorder: "border-l-purple-500",
    headerGradient: "bg-gradient-to-r from-purple-500 to-purple-600",
    icon: ClipboardCheck,
    badgeBg: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
  },
  "follow_up": { 
    accent: "text-amber-600 dark:text-amber-400",
    accentBorder: "border-l-amber-500",
    headerGradient: "bg-gradient-to-r from-amber-500 to-amber-600",
    icon: Clock,
    badgeBg: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
  },
  "not_interested": { 
    accent: "text-rose-600 dark:text-rose-400",
    accentBorder: "border-l-rose-500",
    headerGradient: "bg-gradient-to-r from-rose-500 to-rose-600",
    icon: UserX,
    badgeBg: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
  },
  "no_answer": { 
    accent: "text-slate-600 dark:text-slate-400",
    accentBorder: "border-l-slate-400",
    headerGradient: "bg-gradient-to-r from-slate-500 to-slate-600",
    icon: PhoneMissed,
    badgeBg: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
  },
};

function hexToGradientStyle(hexColor: string): React.CSSProperties | null {
  const preset = COLOR_PRESETS.find(p => p.hex.toLowerCase() === hexColor.toLowerCase());
  if (preset) {
    return null;
  }
  const darkerHex = adjustColorBrightness(hexColor, -20);
  return {
    background: `linear-gradient(to right, ${hexColor}, ${darkerHex})`,
  };
}

function adjustColorBrightness(hex: string, percent: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + percent));
  const b = Math.min(255, Math.max(0, (num & 0x0000FF) + percent));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function getStageTheme(stageName: string, customColor?: string) {
  const key = stageName.toLowerCase().replace(/\s+/g, "_");
  const baseTheme = stageThemes[key] || {
    accent: "text-slate-600 dark:text-slate-400",
    accentBorder: "border-l-slate-400",
    headerGradient: "bg-gradient-to-r from-slate-500 to-slate-600",
    icon: Users,
    badgeBg: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
  };
  
  if (customColor && customColor !== "#6B7280") {
    const preset = COLOR_PRESETS.find(p => p.hex.toLowerCase() === customColor.toLowerCase());
    if (preset) {
      return {
        ...baseTheme,
        headerGradient: `bg-gradient-to-r ${preset.gradient}`,
        customColorStyle: null,
      };
    }
    return {
      ...baseTheme,
      headerGradient: "",
      customColorStyle: hexToGradientStyle(customColor),
    };
  }
  
  return { ...baseTheme, customColorStyle: null };
}

function ScoreIndicator({ score }: { score: number | null }) {
  const { t } = useTranslation();
  if (score === null || score === undefined) {
    return (
      <div className="flex items-center justify-center w-10 h-10 rounded-full bg-muted">
        <span className="text-xs font-medium text-muted-foreground">--</span>
      </div>
    );
  }

  const getScoreColor = (s: number) => {
    if (s >= 80) return { ring: "stroke-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/50", text: "text-emerald-700 dark:text-emerald-400" };
    if (s >= 60) return { ring: "stroke-amber-500", bg: "bg-amber-50 dark:bg-amber-950/50", text: "text-amber-700 dark:text-amber-400" };
    if (s >= 40) return { ring: "stroke-blue-500", bg: "bg-blue-50 dark:bg-blue-950/50", text: "text-blue-700 dark:text-blue-400" };
    return { ring: "stroke-slate-400", bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-600 dark:text-slate-400" };
  };

  const colors = getScoreColor(score);
  const circumference = 2 * Math.PI * 16;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className={`relative flex items-center justify-center w-10 h-10 rounded-full ${colors.bg}`}>
      <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-muted/30"
        />
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className={colors.ring}
        />
      </svg>
      <span className={`absolute text-xs font-bold ${colors.text}`}>{score}</span>
    </div>
  );
}

function SentimentIcon({ sentiment }: { sentiment: string | null }) {
  if (!sentiment) return null;
  if (sentiment === "positive") return <TrendingUp className="w-4 h-4 text-emerald-500" />;
  if (sentiment === "negative") return <TrendingDown className="w-4 h-4 text-rose-500" />;
  return <Minus className="w-4 h-4 text-muted-foreground" />;
}

function ActivityIndicators({
  lead,
  sheetInfo,
  appointmentInfo,
}: {
  lead: Lead;
  sheetInfo?: LeadSheetInfo | null;
  appointmentInfo?: LeadAppointmentInfo | null;
}) {
  const { t } = useTranslation();
  const activities: Array<{
    icon: any;
    color: string;
    bg: string;
    label: string;
    onClick?: (e: React.MouseEvent) => void;
  }> = [];
  
  if (lead.hasAppointment) {
    const dateLabel = appointmentInfo?.appointmentDate
      ? `${String(appointmentInfo.appointmentDate).split("T")[0]}${
          appointmentInfo.appointmentTime ? ` at ${String(appointmentInfo.appointmentTime).slice(0, 5)}` : ""
        }`
      : lead.appointmentDate
      ? String(lead.appointmentDate).split("T")[0]
      : null;
    const targetCalendarUrl =
      appointmentInfo?.calendarUrl ||
      buildGoogleCalendarUrls(lead.appointmentDate).calendarUrl;
    activities.push({ 
      icon: Calendar, 
      color: "text-blue-500", 
      bg: "bg-blue-100 dark:bg-blue-900/50 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors cursor-pointer ring-1 ring-blue-500/30", 
      label: dateLabel
        ? `📅 Booked (${dateLabel}) — Click to open this slot in Google Calendar`
        : "📅 Appointment Booked — Click to open Google Calendar",
      onClick: (e) => {
        e.stopPropagation();
        window.open(targetCalendarUrl, "_blank", "noopener,noreferrer");
      }
    });
  }
  if (sheetInfo) {
    activities.push({ 
      icon: FileSpreadsheet, 
      color: "text-emerald-500", 
      bg: "bg-emerald-100 dark:bg-emerald-900/50 hover:bg-emerald-200 dark:hover:bg-emerald-800 transition-colors cursor-pointer ring-1 ring-emerald-500/30", 
      label: `📊 Google Sheet: ${sheetInfo.spreadsheetName}${sheetInfo.rowIndex ? ` (Row ${sheetInfo.rowIndex})` : ''} — Click to open`,
      onClick: (e) => {
        e.stopPropagation();
        window.open(sheetInfo.url, "_blank", "noopener,noreferrer");
      }
    });
  }
  if (lead.hasFormSubmission) {
    activities.push({ icon: ClipboardCheck, color: "text-purple-500", bg: "bg-purple-100 dark:bg-purple-900/50", label: t("crmPage.formSubmitted") });
  }
  if (lead.hasTransfer) {
    activities.push({ icon: PhoneForwarded, color: "text-violet-500", bg: "bg-violet-100 dark:bg-violet-900/50", label: t("crmPage.transferred") });
  }
  if (lead.hasCallback) {
    activities.push({ icon: PhoneCall, color: "text-amber-500", bg: "bg-amber-100 dark:bg-amber-900/50", label: t("crmPage.callbackScheduled") });
  }

  if (activities.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5">
      {activities.map((activity, index) => (
        <div 
          key={index} 
          className={`flex items-center justify-center w-6 h-6 rounded-md ${activity.bg}`}
          title={activity.label}
          onClick={activity.onClick}
        >
          <activity.icon className={`w-3.5 h-3.5 ${activity.color}`} />
        </div>
      ))}
    </div>
  );
}

function LeadCard({ lead, onClick, stageColor, isSelected, onToggleSelect, campaignName, sheetInfo, appointmentInfo }: { 
  lead: Lead; 
  onClick: () => void; 
  stageColor?: string;
  isSelected?: boolean;
  onToggleSelect?: (leadId: string) => void;
  campaignName?: string | null;
  sheetInfo?: LeadSheetInfo | null;
  appointmentInfo?: LeadAppointmentInfo | null;
}) {
  const { t } = useTranslation();
  const hasValidPhone = lead.phone && lead.phone !== 'Unknown' && lead.phone.trim() !== '';
  const fullName = [lead.firstName, lead.lastName].filter(Boolean).join(" ");
  // Primary display: Name if available, otherwise phone, otherwise email, otherwise Unknown
  const primaryDisplay = fullName || (hasValidPhone ? lead.phone : (lead.email || t("crmPage.unknownContact")));
  const secondaryDisplay = fullName && hasValidPhone ? lead.phone : null;
  const theme = getStageTheme(lead.stage, stageColor);
  
  const description = lead.aiSummary || 
    (lead.appointmentDetails?.notes ? `Appointment: ${lead.appointmentDetails.notes}` : null) ||
    (lead.customFields?.requirement ? `Requirement: ${lead.customFields.requirement}` : null) ||
    (lead.transcript ? (typeof lead.transcript === 'string' ? lead.transcript : JSON.stringify(lead.transcript)).slice(0, 80) + "..." : null);

  const timeAgo = (() => {
    const activityDate = lead.lastCallAt || lead.updatedAt || lead.createdAt;
    if (!activityDate) return null;
    const diff = Date.now() - new Date(activityDate).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t("crmPage.justNow");
    if (minutes < 60) return t("crmPage.minutesAgo", { count: minutes, defaultValue: "{{count}}m ago" });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t("crmPage.hoursAgo", { count: hours });
    const days = Math.floor(hours / 24);
    return t("crmPage.daysAgo", { count: days });
  })();

  const borderStyle = stageColor && stageColor !== "#6B7280" 
    ? { borderLeftColor: stageColor } 
    : undefined;

  const hasNotes = (lead.notesCount ?? 0) > 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.15 }}
      className="group"
    >
      <Card 
        className={`cursor-pointer hover-elevate transition-all bg-card border-l-[3px] ${!borderStyle ? theme.accentBorder : ''} ${isSelected ? 'ring-2 ring-primary' : ''}`}
        onClick={onClick}
        data-testid={`lead-card-${lead.id}`}
        style={borderStyle}
      >
        <CardContent className="p-3">
          <div className="flex flex-col gap-2">
            {/* Header row: Checkbox, Score, Phone/Name, Notes icon */}
            <div className="flex items-center gap-2">
              {onToggleSelect && (
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelect(lead.id)}
                  onClick={(e) => e.stopPropagation()}
                  className="shrink-0"
                  data-testid={`select-lead-${lead.id}`}
                />
              )}
              
              {/* Lead Score */}
              <ScoreIndicator score={lead.leadScore} />
              
              {/* Name & Phone display */}
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-sm text-foreground truncate" data-testid={`lead-primary-${lead.id}`}>
                  {primaryDisplay}
                </h4>
                {secondaryDisplay && (
                  <p className="text-[11px] text-muted-foreground font-mono truncate">
                    {secondaryDisplay}
                  </p>
                )}
              </div>
              
              {/* Notes icon - show if notes exist */}
              {hasNotes && (
                <div 
                  className="flex items-center justify-center w-6 h-6 rounded-md bg-blue-100 dark:bg-blue-900/50"
                  title={t("crmPage.notes")}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                </div>
              )}
            </div>

            {/* Campaign & Source & Google Sheet Badge */}
            {(campaignName || lead.sourceType || sheetInfo) && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {campaignName ? (
                  <Badge 
                    variant="outline" 
                    className="text-[10px] px-1.5 py-0 h-4 bg-primary/10 text-primary border-primary/25 flex items-center gap-1 font-medium max-w-[190px] truncate"
                    title={`Campaign: ${campaignName}`}
                  >
                    <Megaphone className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{campaignName}</span>
                  </Badge>
                ) : lead.sourceType === 'incoming' ? (
                  <Badge 
                    variant="outline" 
                    className="text-[10px] px-1.5 py-0 h-4 bg-blue-500/10 text-blue-400 border-blue-500/25 flex items-center gap-1 font-medium"
                  >
                    <PhoneIncoming className="w-2.5 h-2.5 shrink-0" />
                    <span>Inbound</span>
                  </Badge>
                ) : null}

                {sheetInfo && (
                  <Badge 
                    variant="outline" 
                    className="text-[10px] px-1.5 py-0 h-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20 cursor-pointer flex items-center gap-1 shrink-0 font-medium transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(sheetInfo.url, "_blank", "noopener,noreferrer");
                    }}
                    title={`Open ${sheetInfo.spreadsheetName} in Google Sheets${sheetInfo.rowIndex ? ` (Row ${sheetInfo.rowIndex})` : ''}`}
                  >
                    <FileSpreadsheet className="w-2.5 h-2.5 shrink-0 text-emerald-500" />
                    <span className="truncate max-w-[100px]">{sheetInfo.spreadsheetName}</span>
                    {sheetInfo.rowIndex && <span className="opacity-75 text-[9px]">#{sheetInfo.rowIndex}</span>}
                    <ExternalLink className="w-2 h-2 shrink-0 opacity-70" />
                  </Badge>
                )}
              </div>
            )}

            {/* Description - AI Summary */}
            {description && (
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {description}
              </p>
            )}

            {/* Tags display */}
            {lead.tags && lead.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {lead.tags.slice(0, 3).map((tag, idx) => (
                  <Badge 
                    key={idx} 
                    variant="secondary" 
                    className="text-[10px] px-1.5 py-0 h-4 bg-primary/10 text-primary hover:bg-primary/20"
                  >
                    <Tag className="w-2.5 h-2.5 mr-0.5" />
                    {tag}
                  </Badge>
                ))}
                {lead.tags.length > 3 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                    +{lead.tags.length - 3}
                  </Badge>
                )}
              </div>
            )}

            {/* Footer: Activity indicators and time */}
            <div className="flex items-center justify-between pt-1 border-t border-border/50">
              <div className="flex items-center gap-2">
                <ActivityIndicators lead={lead} sheetInfo={sheetInfo} appointmentInfo={appointmentInfo} />
                {lead.sentiment && <SentimentIcon sentiment={lead.sentiment} />}
              </div>
              {timeAgo && (
                <span className="text-[10px] text-muted-foreground">{timeAgo}</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function KanbanColumn({ stage, leads, onLeadClick, onDrop, onSort, selectedLeadIds, onToggleSelect, campaignMap }: { 
  stage: LeadStage; 
  leads: Lead[]; 
  onLeadClick: (lead: Lead) => void;
  onDrop: (leadId: string, newStage: string, newStageId: string) => void;
  onSort: (stageId: string, sortBy: "score" | "date") => void;
  selectedLeadIds?: Set<string>;
  onToggleSelect?: (leadId: string) => void;
  campaignMap?: Map<string, string>;
}) {
  const { t } = useTranslation();
  const theme = getStageTheme(stage.name, stage.color);
  const StageIcon = theme.icon;
  
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add("ring-2", "ring-white/30");
  };
  
  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("ring-2", "ring-white/30");
  };
  
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("ring-2", "ring-white/30");
    const leadId = e.dataTransfer.getData("leadId");
    if (leadId) {
      onDrop(leadId, stage.name, stage.id);
    }
  };

  return (
    <div 
      className="flex flex-col min-w-[300px] max-w-[300px] rounded-xl overflow-hidden transition-all border border-border/50 bg-card"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-testid={`kanban-column-${stage.id}`}
    >
      <div 
        className={`${theme.headerGradient} px-4 py-3 text-white`}
        style={theme.customColorStyle || undefined}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/20">
              <StageIcon className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-sm uppercase tracking-wide">
              {stage.name.replace(/_/g, " ")}
            </h3>
            <Badge className="h-5 px-1.5 text-[10px] font-medium bg-white/20 text-white border-0">
              {leads.length}
            </Badge>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-white/80 hover:text-white hover:bg-white/20" data-testid={`column-menu-${stage.id}`}>
                <ArrowDownUp className="w-3.5 h-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onSort(stage.id, "score")} data-testid={`sort-score-${stage.id}`}>
                <Star className="w-4 h-4 mr-2" /> {t("crmPage.sortByScore")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onSort(stage.id, "date")} data-testid={`sort-date-${stage.id}`}>
                <Clock className="w-4 h-4 mr-2" /> {t("crmPage.sortByDate")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      
      <ScrollArea className="flex-1 p-2" style={{ maxHeight: "calc(100vh - 260px)" }}>
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {leads.map((lead) => (
              <div
                key={lead.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("leadId", lead.id);
                }}
              >
                <LeadCard 
                  lead={lead} 
                  onClick={() => onLeadClick(lead)} 
                  stageColor={stage.color}
                  isSelected={selectedLeadIds?.has(lead.id)}
                  onToggleSelect={onToggleSelect}
                  campaignName={lead.campaignId ? campaignMap?.get(lead.campaignId) : null}
                />
              </div>
            ))}
          </AnimatePresence>
          {leads.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center mb-2">
                <StageIcon className={`w-4 h-4 ${theme.accent}`} />
              </div>
              <p className="text-xs text-muted-foreground">{t("crmPage.noLeads")}</p>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">{t("crmPage.dropLeadsHere")}</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function AIKanbanColumn({ 
  category, 
  leads, 
  total,
  onLeadClick, 
  selectedLeadIds, 
  onToggleSelect,
  highlighted = false,
  sortBy,
  onSortChange,
  onColorChange,
  onLeadDrop,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  campaignMap,
  getLeadSheetInfo,
  getLeadAppointmentInfo
}: { 
  category: { id: AICategory; label: string; color: string };
  leads: Lead[]; 
  total: number;
  onLeadClick: (lead: Lead) => void;
  selectedLeadIds?: Set<string>;
  onToggleSelect?: (leadId: string) => void;
  highlighted?: boolean;
  sortBy?: 'newest' | 'oldest' | 'score-high' | 'score-low';
  onSortChange?: (sortBy: 'newest' | 'oldest' | 'score-high' | 'score-low') => void;
  onColorChange?: (color: string) => void;
  onLeadDrop?: (leadId: string, targetCategory: AICategory) => void;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  campaignMap?: Map<string, string>;
  getLeadSheetInfo?: (lead: Lead) => LeadSheetInfo | null;
  getLeadAppointmentInfo?: (lead: Lead) => LeadAppointmentInfo | null;
}) {
  const { t } = useTranslation();
  const categoryInfo = AI_CATEGORIES.find(c => c.id === category.id);
  const Icon = categoryInfo?.icon || Zap;

  return (
    <div 
      className={`flex flex-col min-w-[300px] max-w-[300px] rounded-xl overflow-hidden transition-all border bg-card ${
        highlighted ? 'border-primary ring-2 ring-primary/30 shadow-lg' : 'border-border/50 opacity-90'
      } ${isDragging ? 'opacity-50 scale-95' : ''} ${isDragOver ? 'ring-2 ring-blue-400 scale-[1.02]' : ''}`}
      data-testid={`ai-kanban-column-${category.id}`}
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      <div 
        className="px-4 py-3 text-white cursor-grab active:cursor-grabbing"
        style={{ backgroundColor: category.color }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GripVertical className="w-4 h-4 text-white/60" />
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/20">
              <Icon className="w-4 h-4" />
            </div>
            <h3 className="font-semibold text-sm uppercase tracking-wide">
              {t(`crmPage.categories.${category.id}`, { defaultValue: category.label })}
            </h3>
            <Badge className="h-5 px-1.5 text-[10px] font-medium bg-white/20 text-white border-0">
              {total}
            </Badge>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-white/80 hover:text-white hover:bg-white/20">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem 
                onClick={() => onSortChange?.('newest')}
                className={sortBy === 'newest' ? 'bg-accent' : ''}
              >
                <ArrowDownUp className="w-4 h-4 mr-2" />
                {t("crmPage.sortNewest")}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onSortChange?.('oldest')}
                className={sortBy === 'oldest' ? 'bg-accent' : ''}
              >
                <ArrowDownUp className="w-4 h-4 mr-2" />
                {t("crmPage.sortOldest")}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onSortChange?.('score-high')}
                className={sortBy === 'score-high' ? 'bg-accent' : ''}
              >
                <Star className="w-4 h-4 mr-2" />
                {t("crmPage.sortScoreHigh")}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => onSortChange?.('score-low')}
                className={sortBy === 'score-low' ? 'bg-accent' : ''}
              >
                <Star className="w-4 h-4 mr-2" />
                {t("crmPage.sortScoreLow")}
              </DropdownMenuItem>
              <Separator className="my-1" />
              <div className="px-2 py-1.5">
                <p className="text-xs font-medium mb-2">{t("crmPage.columnColor")}</p>
                <div className="grid grid-cols-4 gap-1">
                  {COLOR_PRESETS.slice(0, 8).map((preset) => (
                    <button
                      key={preset.hex}
                      className={`w-6 h-6 rounded-md transition-transform hover:scale-110 ${
                        category.color.toLowerCase() === preset.hex.toLowerCase() ? 'ring-2 ring-primary ring-offset-1' : ''
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      onClick={() => onColorChange?.(preset.hex)}
                      title={preset.name}
                    />
                  ))}
                </div>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      
      <ScrollArea 
        className="flex-1 p-2" 
        style={{ maxHeight: "calc(100vh - 260px)" }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const leadId = e.dataTransfer.getData("leadId");
          if (leadId && onLeadDrop) {
            onLeadDrop(leadId, category.id);
          }
        }}
      >
        <div className="space-y-2">
          <AnimatePresence mode="popLayout">
            {leads.map((lead) => (
              <div 
                key={lead.id}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData("leadId", lead.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
              >
                <LeadCard 
                  lead={lead} 
                  onClick={() => onLeadClick(lead)} 
                  stageColor={category.color}
                  isSelected={selectedLeadIds?.has(lead.id)}
                  onToggleSelect={onToggleSelect}
                  campaignName={lead.campaignId ? campaignMap?.get(lead.campaignId) : null}
                  sheetInfo={getLeadSheetInfo ? getLeadSheetInfo(lead) : null}
                  appointmentInfo={getLeadAppointmentInfo ? getLeadAppointmentInfo(lead) : null}
                />
              </div>
            ))}
          </AnimatePresence>
          {leads.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center min-h-[100px]">
              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center mb-2">
                <Icon className="w-4 h-4" style={{ color: category.color }} />
              </div>
              <p className="text-xs text-muted-foreground">{t("crmPage.noLeads")}</p>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">{t("crmPage.dropLeadsHere")}</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function LeadDetailModal({ lead, open, onClose, stageColor, campaignName, sheetInfo, appointmentInfo }: { 
  lead: Lead | null; 
  open: boolean; 
  onClose: () => void; 
  stageColor?: string;
  campaignName?: string | null;
  sheetInfo?: LeadSheetInfo | null;
  appointmentInfo?: LeadAppointmentInfo | null;
}) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const queryClientRef = useQueryClient();
  const [noteText, setNoteText] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTab, setActiveTab] = useState("notes");

  useEffect(() => {
    if (!open && lead?.id) {
      const audio = document.getElementById(`audio-${lead.id}`) as HTMLAudioElement;
      if (audio) {
        audio.pause();
      }
      setIsPlaying(false);
    }
  }, [open, lead?.id]);

  useEffect(() => {
    return () => {
      if (lead?.id) {
        const audio = document.getElementById(`audio-${lead.id}`) as HTMLAudioElement;
        if (audio) {
          audio.pause();
        }
      }
    };
  }, [lead?.id]);

  const displayName = lead ? [lead.firstName, lead.lastName].filter(Boolean).join(" ") || t("crmPage.unknown") : "";

  const notesQueryKey = `/api/crm/leads/${lead?.id}/notes`;
  const { data: notes = [], isLoading: notesLoading } = useQuery<LeadNote[]>({
    queryKey: [notesQueryKey],
    enabled: !!lead?.id && open,
  });

  const activitiesQueryKey = `/api/crm/leads/${lead?.id}/activities`;
  const { data: activities = [], isLoading: activitiesLoading } = useQuery<LeadActivity[]>({
    queryKey: [activitiesQueryKey],
    enabled: !!lead?.id && open,
  });

  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest("POST", `/api/crm/leads/${lead?.id}/notes`, { content });
    },
    onSuccess: () => {
      toast({ title: t("crmPage.addNote") });
      setNoteText("");
      queryClientRef.invalidateQueries({ queryKey: [notesQueryKey] });
      queryClientRef.invalidateQueries({ queryKey: [activitiesQueryKey] });
    },
    onError: (error: any) => {
      toast({ title: t("common.error"), description: error.message, variant: "destructive" });
    },
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'call': return <Phone className="w-3 h-3" />;
      case 'note': return <MessageSquare className="w-3 h-3" />;
      case 'stage_change': return <ArrowRightLeft className="w-3 h-3" />;
      case 'tag_added': case 'tag_removed': return <Tag className="w-3 h-3" />;
      case 'created': return <Plus className="w-3 h-3" />;
      case 'transfer': return <PhoneForwarded className="w-3 h-3" />;
      case 'appointment': return <Calendar className="w-3 h-3" />;
      default: return <History className="w-3 h-3" />;
    }
  };

  if (!lead) return null;

  const theme = getStageTheme(lead.stage, stageColor);

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="lead-detail-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <ScoreIndicator score={lead.leadScore} />
            <div>
              <span className="text-lg">{displayName}</span>
              <div className="flex items-center gap-2 mt-1">
                <Badge className={theme.badgeBg}>{lead.stage}</Badge>
                {lead.sentiment && (
                  <Badge variant="outline" className="flex items-center gap-1">
                    <SentimentIcon sentiment={lead.sentiment} />
                    <span className="capitalize">{t(`sentiment.${lead.sentiment}`, { defaultValue: lead.sentiment })}</span>
                  </Badge>
                )}
              </div>
            </div>
          </DialogTitle>
          <DialogDescription>
            {t("crmPage.leadDetails")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t("crmPage.phone")}</p>
              <p className="font-mono" data-testid="lead-detail-phone">{lead.phone}</p>
            </div>
            {lead.email && (
              <div>
                <p className="text-sm text-muted-foreground">{t("crmPage.email")}</p>
                <p data-testid="lead-detail-email">{lead.email}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">{t("crmPage.source")}</p>
              {campaignName ? (
                <Badge variant="outline" className="flex items-center gap-1.5 w-fit mt-1 bg-primary/10 text-primary border-primary/30 font-medium">
                  <Megaphone className="w-3.5 h-3.5 text-primary" />
                  <span>{campaignName}</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="flex items-center gap-1 w-fit mt-1">
                  {lead.sourceType === "campaign" ? <Zap className="w-3 h-3" /> : <PhoneCall className="w-3 h-3" />}
                  {lead.sourceType === "campaign" ? t("crmPage.campaigns") : t("crmPage.incoming")}
                </Badge>
              )}
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{t("crmPage.created")}</p>
              <p className="text-sm">{new Date(lead.createdAt).toLocaleDateString()}</p>
            </div>
          </div>

          <Separator />

          <div className="flex flex-wrap gap-2">
            {lead.hasAppointment && (
              <Badge
                className="bg-blue-500 text-white flex items-center gap-1 cursor-pointer hover:bg-blue-600 transition-colors"
                onClick={() =>
                  window.open(
                    appointmentInfo?.calendarUrl || buildGoogleCalendarUrls(lead.appointmentDate).calendarUrl,
                    "_blank",
                    "noopener,noreferrer"
                  )
                }
              >
                <Calendar className="w-3 h-3" /> {t("crmPage.appointmentBooked")}
              </Badge>
            )}
            {sheetInfo && (
              <Badge 
                className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                onClick={() => window.open(sheetInfo.url, '_blank', 'noopener,noreferrer')}
                title="Open Google Sheet in new tab"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>Google Sheet</span>
                {sheetInfo.rowIndex && <span className="opacity-90 font-mono text-[10px]">(Row {sheetInfo.rowIndex})</span>}
                <ExternalLink className="w-3 h-3 ml-0.5 opacity-80" />
              </Badge>
            )}
            {lead.hasFormSubmission && (
              <Badge className="bg-purple-500 text-white flex items-center gap-1">
                <ClipboardCheck className="w-3 h-3" /> {t("crmPage.formSubmitted")}
              </Badge>
            )}
            {lead.hasTransfer && (
              <Badge className="bg-violet-500 text-white flex items-center gap-1">
                <PhoneForwarded className="w-3 h-3" /> {t("crmPage.transferred")}
              </Badge>
            )}
            {lead.hasCallback && (
              <Badge className="bg-amber-500 text-white flex items-center gap-1">
                <PhoneCall className="w-3 h-3" /> {t("crmPage.callbackScheduled")}
              </Badge>
            )}
          </div>

          {/* Appointment Booked Details & Calendar Actions Card */}
          {lead.hasAppointment && (
            <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
                    <span>Appointment Booked</span>
                    <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-500 border-blue-500/20 py-0">
                      Google Calendar
                    </Badge>
                  </h4>
                  {(appointmentInfo?.appointmentDate || lead.appointmentDate) && (
                    <p className="text-xs text-muted-foreground mt-0.5 break-words">
                      {appointmentInfo?.appointmentDate
                        ? `${String(appointmentInfo.appointmentDate).split("T")[0]}${
                            appointmentInfo.appointmentTime
                              ? ` at ${String(appointmentInfo.appointmentTime).slice(0, 5)}`
                              : ""
                          }`
                        : new Date(lead.appointmentDate!).toLocaleString("en-IN", {
                            dateStyle: "full",
                            timeStyle: "short",
                          })}
                      {appointmentInfo?.serviceName ? ` • ${appointmentInfo.serviceName}` : ""}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs gap-1.5 border-blue-500/40 hover:bg-blue-500/10 text-blue-500 font-medium"
                  onClick={() =>
                    window.open(
                      appointmentInfo?.calendarUrl || buildGoogleCalendarUrls(lead.appointmentDate).calendarUrl,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View Slot in Calendar
                </Button>
                {appointmentInfo?.eventUrl && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-500 font-medium"
                    onClick={() => window.open(appointmentInfo.eventUrl!, "_blank", "noopener,noreferrer")}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Event
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 text-xs gap-1.5"
                  onClick={() => {
                    onClose();
                    setLocation('/app/flows/appointments');
                  }}
                >
                  View in Appointments
                </Button>
              </div>

              {(lead.appointmentDetails?.notes || lead.customFields?.requirement) && (
                <div className="text-xs text-muted-foreground bg-background/80 p-2.5 rounded-lg border border-border/50">
                  <span className="font-semibold text-foreground">Customer Requirement / Notes: </span>
                  {lead.appointmentDetails?.notes || lead.customFields?.requirement}
                </div>
              )}
            </div>
          )}

          {/* Google Sheets Sync & Direct Sheet Link Card */}
          {sheetInfo && (
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <span>Google Sheet Linked</span>
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 py-0">
                        Connected
                      </Badge>
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-foreground">{sheetInfo.spreadsheetName}</span>
                      {sheetInfo.sheetTabName && (
                        <span className="text-[11px] bg-muted px-1.5 py-0.5 rounded font-mono">
                          Tab: {sheetInfo.sheetTabName}
                        </span>
                      )}
                      {sheetInfo.rowIndex && (
                        <span className="text-[11px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-mono font-semibold">
                          Row #{sheetInfo.rowIndex}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-emerald-500/40 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium"
                    onClick={() => window.open(sheetInfo.url, '_blank', 'noopener,noreferrer')}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Google Sheet
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => {
                      onClose();
                      setLocation('/app/crm?tab=integrations');
                    }}
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Sync Settings
                  </Button>
                </div>
              </div>
            </div>
          )}

          {lead.recordingUrl && (
            <div>
              <p className="text-sm font-medium mb-2">{t("crmPage.recording")}</p>
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    const audio = document.getElementById(`audio-${lead.id}`) as HTMLAudioElement;
                    if (audio) {
                      if (isPlaying) {
                        audio.pause();
                      } else {
                        audio.play();
                      }
                      setIsPlaying(!isPlaying);
                    }
                  }}
                  data-testid="play-recording-button"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>
                <audio id={`audio-${lead.id}`} src={lead.recordingUrl} onEnded={() => setIsPlaying(false)} className="hidden" />
                <span className="text-sm text-muted-foreground">{t("crmPage.callRecording")}</span>
              </div>
            </div>
          )}

          {lead.aiSummary && (
            <div>
              <p className="text-sm font-medium mb-2">{t("crmPage.aiSummary")}</p>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg" data-testid="lead-ai-summary">{lead.aiSummary}</p>
            </div>
          )}

          {lead.transcript && (
            <div>
              <p className="text-sm font-medium mb-2">{t("crmPage.transcript")}</p>
              <ScrollArea className="h-48 bg-muted p-3 rounded-lg">
                <pre className="text-xs whitespace-pre-wrap font-sans" data-testid="lead-transcript">{lead.transcript}</pre>
              </ScrollArea>
            </div>
          )}

          <Separator />

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full">
              <TabsTrigger value="notes" className="flex-1" data-testid="tab-notes">
                <MessageSquare className="w-4 h-4 mr-2" />
                {t("crmPage.notes")} ({notes.length})
              </TabsTrigger>
              <TabsTrigger value="activity" className="flex-1" data-testid="tab-activity">
                <History className="w-4 h-4 mr-2" />
                {t("crmPage.activity")} ({activities.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="notes" className="mt-4" data-testid="notes-section">
              {notesLoading ? (
                <div className="flex items-center justify-center py-4" data-testid="notes-loading">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : notes.length > 0 ? (
                <div className="space-y-3 mb-4" data-testid="notes-list">
                  {notes.map((note, index) => (
                    <div key={note.id} className="p-3 bg-muted rounded-lg" data-testid={`note-item-${index}`}>
                      <p className="text-sm" data-testid={`note-content-${index}`}>{note.content}</p>
                      <p className="text-xs text-muted-foreground mt-2" data-testid={`note-date-${index}`}>
                        {new Date(note.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mb-4" data-testid="notes-empty">{t("crmPage.noNotes")}</p>
              )}

              <div className="space-y-2">
                <Textarea 
                  placeholder={t("crmPage.addNotePlaceholder")}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  className="min-h-[80px]"
                  data-testid="lead-note-input"
                />
                <Button 
                  onClick={() => noteText.trim() && addNoteMutation.mutate(noteText.trim())}
                  disabled={!noteText.trim() || addNoteMutation.isPending}
                  data-testid="add-note-button"
                >
                  {addNoteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {t("crmPage.addNote")}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="activity" className="mt-4" data-testid="activity-section">
              {activitiesLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : activities.length > 0 ? (
                <ScrollArea className="h-64">
                  <div className="space-y-3" data-testid="activity-list">
                    {activities.map((activity, index) => (
                      <div key={activity.id} className="flex gap-3 p-3 bg-muted rounded-lg" data-testid={`activity-item-${index}`}>
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-background shrink-0">
                          {getActivityIcon(activity.activityType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{activity.title}</p>
                          {activity.description && (
                            <p className="text-xs text-muted-foreground mt-1">{activity.description}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(activity.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <p className="text-sm text-muted-foreground">{t("crmPage.noActivity")}</p>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="close-lead-modal">{t("crmPage.close")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ListViewCard({ lead, onClick, stageColor, isSelected, onToggleSelect, campaignName, sheetInfo, appointmentInfo }: { 
  lead: Lead; 
  onClick: () => void; 
  stageColor?: string;
  isSelected?: boolean;
  onToggleSelect?: (leadId: string) => void;
  campaignName?: string | null;
  sheetInfo?: LeadSheetInfo | null;
  appointmentInfo?: LeadAppointmentInfo | null;
}) {
  const { t } = useTranslation();
  // Show name if available, otherwise show phone number as the display name
  const fullName = [lead.firstName, lead.lastName].filter(Boolean).join(" ");
  const hasValidPhone = lead.phone && lead.phone !== 'Unknown';
  const displayName = fullName || (hasValidPhone ? lead.phone : t("crmPage.unknownContact"));
  const initials = fullName 
    ? fullName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() 
    : (hasValidPhone ? lead.phone!.slice(-2) : "??");
  const theme = getStageTheme(lead.stage, stageColor);
  
  const borderStyle = stageColor && stageColor !== "#6B7280" 
    ? { borderLeftColor: stageColor } 
    : undefined;

  return (
    <Card 
      className={`cursor-pointer hover-elevate transition-all border-l-[3px] ${!borderStyle ? theme.accentBorder : ''} ${isSelected ? 'ring-2 ring-primary' : ''}`}
      style={borderStyle}
      onClick={onClick}
      data-testid={`list-lead-${lead.id}`}
    >
      <CardContent className="p-3">
        <div className="flex items-center gap-3">
          {onToggleSelect && (
            <Checkbox
              checked={isSelected}
              onCheckedChange={() => onToggleSelect(lead.id)}
              onClick={(e) => e.stopPropagation()}
              className="shrink-0"
              data-testid={`select-list-lead-${lead.id}`}
            />
          )}
          <Avatar className="h-9 w-9 shrink-0">
            <AvatarFallback className="text-xs font-medium bg-muted">
              {initials}
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-medium text-sm truncate">{displayName}</h4>
              {campaignName ? (
                <Badge 
                  variant="outline" 
                  className="text-[10px] px-1.5 py-0 h-4 bg-primary/10 text-primary border-primary/25 flex items-center gap-1 font-medium max-w-[170px] truncate"
                  title={`Campaign: ${campaignName}`}
                >
                  <Megaphone className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{campaignName}</span>
                </Badge>
              ) : lead.sourceType === 'incoming' ? (
                <Badge 
                  variant="outline" 
                  className="text-[10px] px-1.5 py-0 h-4 bg-blue-500/10 text-blue-400 border-blue-500/25 flex items-center gap-1 font-medium"
                >
                  <PhoneIncoming className="w-2.5 h-2.5 shrink-0" />
                  <span>Inbound</span>
                </Badge>
              ) : null}
              {sheetInfo && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 cursor-pointer flex items-center gap-1 shrink-0 font-medium transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(sheetInfo.url, "_blank", "noopener,noreferrer");
                  }}
                  title={`Open ${sheetInfo.spreadsheetName} in Google Sheets${sheetInfo.rowIndex ? ` (Row ${sheetInfo.rowIndex})` : ''}`}
                >
                  <FileSpreadsheet className="w-2.5 h-2.5 shrink-0 text-emerald-500" />
                  <span className="truncate max-w-[120px]">{sheetInfo.spreadsheetName}</span>
                  {sheetInfo.rowIndex && <span className="opacity-75 text-[9px]">#{sheetInfo.rowIndex}</span>}
                  <ExternalLink className="w-2 h-2 shrink-0 opacity-70" />
                </Badge>
              )}
            </div>
            {/* Only show phone separately if we have a name (otherwise phone is already the display name) */}
            {fullName && hasValidPhone && (
              <p className="text-xs text-muted-foreground font-mono">{lead.phone}</p>
            )}
          </div>

          <ScoreIndicator score={lead.leadScore ?? (lead.hasAppointment ? 95 : null)} />

          <ActivityIndicators lead={lead} sheetInfo={sheetInfo} appointmentInfo={appointmentInfo} />

          {lead.aiCategory ? (() => {
            const cat = AI_CATEGORIES.find(c => c.id === lead.aiCategory);
            if (!cat) return null;
            const CatIcon = cat.icon;
            return (
              <Badge 
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 border shadow-xs"
                style={{ 
                  backgroundColor: `${cat.color}20`, 
                  color: cat.color,
                  borderColor: `${cat.color}50`
                }}
              >
                <CatIcon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </Badge>
            );
          })() : (
            <Badge variant="outline" className="text-[11px] text-muted-foreground/70 border-dashed">
              Uncategorized
            </Badge>
          )}

          <Badge className={theme.badgeBg} variant="secondary">
            {lead.stage.replace(/_/g, " ")}
          </Badge>
          
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {new Date(lead.createdAt).toLocaleDateString()}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

// CRM Filter Settings Dialog Component with local state buffering
function CRMFilterSettingsDialog({
  open,
  onOpenChange,
  categoryPreferences,
  stages,
  onSave,
  isSaving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryPreferences?: CrmCategoryPreferences;
  stages: LeadStage[];
  onSave: (settings: {
    hideLeadsWithoutPhone?: boolean;
    hotScoreThreshold?: number;
    warmScoreThreshold?: number;
    hiddenCategories?: string[];
  }) => void;
  isSaving: boolean;
}) {
  // Local state for buffering changes
  const [localSettings, setLocalSettings] = useState({
    hideLeadsWithoutPhone: false,
    hotScoreThreshold: 80,
    warmScoreThreshold: 50,
    hiddenCategories: [] as string[],
  });
    const { t } = useTranslation();

  // Sync local state when dialog opens or preferences change
  useEffect(() => {
    if (open && categoryPreferences) {
      setLocalSettings({
        hideLeadsWithoutPhone: categoryPreferences.hideLeadsWithoutPhone ?? false,
        hotScoreThreshold: categoryPreferences.hotScoreThreshold ?? 80,
        warmScoreThreshold: categoryPreferences.warmScoreThreshold ?? 50,
        hiddenCategories: categoryPreferences.hiddenCategories ?? [],
      });
    }
  }, [open, categoryPreferences]);

  const handleSave = () => {
    onSave(localSettings);
    onOpenChange(false);
  };

  const toggleCategory = (catId: string) => {
    setLocalSettings(prev => ({
      ...prev,
      hiddenCategories: prev.hiddenCategories.includes(catId)
        ? prev.hiddenCategories.filter(id => id !== catId)
        : [...prev.hiddenCategories, catId],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="filter-settings-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            {t("crmSettings.title", { defaultValue: "CRM Filter Settings" })}
          </DialogTitle>
          <DialogDescription>
            {t("crmSettings.description", { defaultValue: "Configure how leads are displayed and filtered in your CRM." })}
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="max-h-[60vh]">
          <div className="space-y-6 py-4 pr-4">
            {/* Hide leads without phone toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">{t("crmSettings.hideLeadsWithoutPhone", { defaultValue: "Hide leads without phone" })}</Label>
                <p className="text-xs text-muted-foreground">
                  {t("crmSettings.hideLeadsWithoutPhoneDesc", { defaultValue: "Only show leads that have a valid phone number" })}
                </p>
              </div>
              <Switch
                checked={localSettings.hideLeadsWithoutPhone}
                onCheckedChange={(checked) => {
                  setLocalSettings(prev => ({ ...prev, hideLeadsWithoutPhone: checked }));
                }}
                data-testid="toggle-hide-no-phone"
              />
            </div>

            <Separator />

            {/* Score Thresholds */}
            <div className="space-y-4">
              <Label className="text-sm font-medium">{t("crmSettings.scoreThresholds", { defaultValue: "Lead Score Thresholds" })}</Label>
              <p className="text-xs text-muted-foreground mb-4">
                {t("crmSettings.scoreThresholdsDesc", { defaultValue: "Define score ranges for Hot and Warm lead classifications" })}
              </p>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-orange-500" />
                      <span className="text-sm">{t("crmSettings.hotLeadThreshold", { defaultValue: "Hot Lead Threshold" })}</span>
                    </div>
                    <span className="text-sm font-medium">{localSettings.hotScoreThreshold}+</span>
                  </div>
                  <Slider
                    value={[localSettings.hotScoreThreshold]}
                    onValueChange={([value]) => {
                      setLocalSettings(prev => ({ ...prev, hotScoreThreshold: value }));
                    }}
                    min={50}
                    max={100}
                    step={5}
                    className="w-full"
                    data-testid="slider-hot-threshold"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm">{t("crmSettings.warmLeadThreshold", { defaultValue: "Warm Lead Threshold" })}</span>
                    </div>
                    <span className="text-sm font-medium">{localSettings.warmScoreThreshold}+</span>
                  </div>
                  <Slider
                    value={[localSettings.warmScoreThreshold]}
                    onValueChange={([value]) => {
                      setLocalSettings(prev => ({ ...prev, warmScoreThreshold: value }));
                    }}
                    min={20}
                    max={79}
                    step={5}
                    className="w-full"
                    data-testid="slider-warm-threshold"
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Hidden Categories */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">{t("crmSettings.visibleCategories", { defaultValue: "Visible Categories" })}</Label>
              <p className="text-xs text-muted-foreground mb-2">
                {t("crmSettings.visibleCategoriesDesc", { defaultValue: "Choose which AI categories to show in the kanban view" })}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {AI_CATEGORIES.map((cat) => {
                  const isHidden = localSettings.hiddenCategories.includes(cat.id);
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center gap-2 p-2 rounded-md border hover-elevate cursor-pointer"
                      onClick={() => toggleCategory(cat.id)}
                      data-testid={`toggle-category-${cat.id}`}
                    >
                      {isHidden ? (
                        <EyeOff className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <Eye className="w-4 h-4 text-primary" />
                      )}
                      <span className={`text-sm ${isHidden ? 'text-muted-foreground' : ''}`}>
                        {t(`crmPage.categories.${cat.id}`, { defaultValue: cat.label })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </ScrollArea>
        
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="cancel-filter-settings">
            {t("common.cancel", { defaultValue: "Cancel" })}
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="save-filter-settings">
            {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
            {t("common.save", { defaultValue: "Save Settings" })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export default function CRMPage() {
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClientRef = useQueryClient();
  const [viewMode, setViewMode] = useState<"kanban" | "list" | "analytics" | "integrations" | "sales_team" | "whatsapp_ai" | "support_tickets" | "whitelabel" | "marketing" | "compliance">("kanban");
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [selectedSourceId, setSelectedSourceId] = useState<string>("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [columnSorts, setColumnSorts] = useState<Record<string, "score" | "date">>({});
  const [listPage, setListPage] = useState(1);
  const [colorSettingsOpen, setColorSettingsOpen] = useState(false);
  const [filterSettingsOpen, setFilterSettingsOpen] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [bulkActionOpen, setBulkActionOpen] = useState(false);
  const [bulkStageDialogOpen, setBulkStageDialogOpen] = useState(false);
  const [bulkTagDialogOpen, setBulkTagDialogOpen] = useState(false);
  const [newTagInput, setNewTagInput] = useState("");
  const LEADS_PER_PAGE = 50;

  // CRM Navigation Tabs horizontal scroll & next/prev navigation
  const navTabsRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkTabsScroll = () => {
    const el = navTabsRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 6);
  };

  useEffect(() => {
    checkTabsScroll();
    const el = navTabsRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkTabsScroll, { passive: true });
    window.addEventListener("resize", checkTabsScroll);
    return () => {
      el.removeEventListener("scroll", checkTabsScroll);
      window.removeEventListener("resize", checkTabsScroll);
    };
  }, []);

  const scrollNav = (direction: "left" | "right") => {
    const el = navTabsRef.current;
    if (!el) return;
    const scrollAmount = direction === "left" ? -300 : 300;
    el.scrollBy({ left: scrollAmount, behavior: "smooth" });
    setTimeout(checkTabsScroll, 350);
  };

  // Auto-scroll active tab into view when viewMode changes
  useEffect(() => {
    if (navTabsRef.current) {
      const activeBtn = navTabsRef.current.querySelector<HTMLButtonElement>(
        `[data-testid="view-${viewMode === 'sales_team' ? 'sales-team' : viewMode === 'whatsapp_ai' ? 'whatsapp-ai' : viewMode === 'support_tickets' ? 'support-tickets' : viewMode === 'marketing' ? 'marketing' : viewMode === 'compliance' ? 'compliance' : viewMode}"]`
      );
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
    setTimeout(checkTabsScroll, 300);
  }, [viewMode]);

  // White-label & Industry profile
  const { data: whitelabelConfig } = useQuery<{
    businessName?: string;
    tagline?: string;
    logoUrl?: string;
    leadTerm?: string;
    appointmentTerm?: string;
    primaryColor?: string;
  }>({
    queryKey: ["/api/crm/whitelabel"],
  });

  // Dynamically apply white-label brand theme color to CRM
  useEffect(() => {
    if (whitelabelConfig?.primaryColor) {
      const hsl = hexToHsl(whitelabelConfig.primaryColor);
      if (hsl) {
        document.documentElement.style.setProperty('--primary', hsl);
        document.documentElement.style.setProperty('--primary-foreground', '0 0% 100%');
        document.documentElement.style.setProperty('--ring', hsl);
        document.documentElement.style.setProperty('--brand', hsl);
        document.documentElement.style.setProperty('--brand-foreground', '0 0% 100%');
      }
    }
  }, [whitelabelConfig?.primaryColor]);
  
  // AI Category filtering - only show qualified prospects
  const [aiCategoryFilter, setAiCategoryFilter] = useState<AICategory | "all">("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [loadedLeads, setLoadedLeads] = useState<Lead[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [totalLeads, setTotalLeads] = useState(0);
  
  // Column drag-and-drop state
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);

  // Sales Team & Site Visit notifications
  const [salesBannerDismissed, setSalesBannerDismissed] = useState(false);
  const { data: salesStats } = useQuery<{
    totalVisits: number;
    unassignedCount: number;
    todayVisitsCount: number;
    latestUnassigned: any;
  }>({
    queryKey: ["/api/sales-team/notifications/stats"],
    refetchInterval: 15000,
  });
  const unassignedVisitsCount = salesStats?.unassignedCount || 0;
  const latestUnassignedVisit = salesStats?.latestUnassigned;

  // Support Tickets open count badge
  const { data: supportMetrics } = useQuery<{ openTickets: number; inProgressTickets: number }>({
    queryKey: ["/api/support-tickets/metrics"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/support-tickets/metrics");
      return res.json();
    },
    refetchInterval: 25000,
  });
  const openSupportTicketsCount = (supportMetrics?.openTickets || 0) + (supportMetrics?.inProgressTickets || 0);

  const { data: analytics, isLoading: analyticsLoading } = useQuery<CRMAnalytics>({
    queryKey: ["/api/crm/analytics"],
    enabled: viewMode === "analytics",
  });

  const { data: allTags = [] } = useQuery<string[]>({
    queryKey: ["/api/crm/tags"],
  });

  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeadIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(leadId)) {
        newSet.delete(leadId);
      } else {
        newSet.add(leadId);
      }
      return newSet;
    });
  };

  const selectAllLeads = () => {
    if (selectedLeadIds.size === filteredLeads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(filteredLeads.map(l => l.id)));
    }
  };

  const clearSelection = () => setSelectedLeadIds(new Set());

  const { data: stages = [], isLoading: stagesLoading } = useQuery<LeadStage[]>({
    queryKey: ["/api/crm/stages"],
  });

  // CRM Category Preferences (colors, column order, sorting)
  const { data: categoryPreferences, isLoading: preferencesLoading } = useQuery<CrmCategoryPreferences>({
    queryKey: ["/api/crm/preferences"],
  });

  // Compute ordered categories based on preferences (excluding hidden ones)
  const orderedCategories = useMemo(() => {
    const defaultOrder = AI_CATEGORIES.map(c => c.id);
    const order = categoryPreferences?.columnOrder || defaultOrder;
    const hiddenCategories = categoryPreferences?.hiddenCategories ?? [];
    
    return order
      .filter(id => AI_CATEGORIES.some(c => c.id === id))
      .filter(id => !hiddenCategories.includes(id)) // Exclude hidden categories
      .map(id => {
        const cat = AI_CATEGORIES.find(c => c.id === id)!;
        const customColor = categoryPreferences?.colorOverrides?.[id];
        return {
          ...cat,
          color: customColor || cat.color,
        };
      });
  }, [categoryPreferences]);

  const updateCategoryColorMutation = useMutation({
    mutationFn: async ({ categoryId, color }: { categoryId: string; color: string }) => {
      return apiRequest("PATCH", `/api/crm/preferences/color/${categoryId}`, { color });
    },
    onMutate: async ({ categoryId, color }: { categoryId: string; color: string }) => {
      await queryClientRef.cancelQueries({ queryKey: ["/api/crm/preferences"] });
      const previousPrefs = queryClientRef.getQueryData<CrmCategoryPreferences>(["/api/crm/preferences"]);
      queryClientRef.setQueryData<CrmCategoryPreferences>(["/api/crm/preferences"], (old) => ({
        id: old?.id ?? '',
        userId: old?.userId ?? '',
        hideLeadsWithoutPhone: old?.hideLeadsWithoutPhone ?? false,
        categoryPipelineMappings: old?.categoryPipelineMappings ?? {},
        hotScoreThreshold: old?.hotScoreThreshold ?? 0,
        warmScoreThreshold: old?.warmScoreThreshold ?? 0,
        hiddenCategories: old?.hiddenCategories ?? [],
        colorOverrides: { ...(old?.colorOverrides || {}), [categoryId]: color },
        columnOrder: old?.columnOrder || [],
        columnSortPreferences: old?.columnSortPreferences || {},
      }));
      return { previousPrefs };
    },
    onError: (error: any, _variables, context) => {
      if (context?.previousPrefs) {
        queryClientRef.setQueryData(["/api/crm/preferences"], context.previousPrefs);
      }
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
    onSettled: () => {
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/preferences"] });
    },
  });

  const updateColumnOrderMutation = useMutation({
    mutationFn: async (columnOrder: string[]) => {
      return apiRequest("PATCH", "/api/crm/preferences/order", { columnOrder });
    },
    onMutate: async (newOrder: string[]) => {
      await queryClientRef.cancelQueries({ queryKey: ["/api/crm/preferences"] });
      const previousPrefs = queryClientRef.getQueryData<CrmCategoryPreferences>(["/api/crm/preferences"]);
      queryClientRef.setQueryData<CrmCategoryPreferences>(["/api/crm/preferences"], (old) => ({
        id: old?.id ?? '',
        userId: old?.userId ?? '',
        hideLeadsWithoutPhone: old?.hideLeadsWithoutPhone ?? false,
        categoryPipelineMappings: old?.categoryPipelineMappings ?? {},
        hotScoreThreshold: old?.hotScoreThreshold ?? 0,
        warmScoreThreshold: old?.warmScoreThreshold ?? 0,
        hiddenCategories: old?.hiddenCategories ?? [],
        columnOrder: newOrder,
        colorOverrides: old?.colorOverrides || {},
        columnSortPreferences: old?.columnSortPreferences || {},
      }));
      return { previousPrefs };
    },
    onError: (error: any, _variables, context) => {
      if (context?.previousPrefs) {
        queryClientRef.setQueryData(["/api/crm/preferences"], context.previousPrefs);
      }
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
    onSettled: () => {
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/preferences"] });
    },
  });

  const updateColumnSortMutation = useMutation({
    mutationFn: async ({ categoryId, sortBy }: { categoryId: string; sortBy: 'newest' | 'oldest' | 'score-high' | 'score-low' }) => {
      return apiRequest("PATCH", `/api/crm/preferences/sort/${categoryId}`, { sortBy });
    },
    onSuccess: () => {
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/preferences"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Filter settings mutation
  const updateFilterSettingsMutation = useMutation({
    mutationFn: async (settings: {
      hideLeadsWithoutPhone?: boolean;
      categoryPipelineMappings?: Record<string, string>;
      hotScoreThreshold?: number;
      warmScoreThreshold?: number;
      hiddenCategories?: string[];
    }) => {
      return apiRequest("PATCH", "/api/crm/preferences", settings);
    },
    onSuccess: () => {
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/preferences"] });
      queryClientRef.invalidateQueries({ queryKey: [aiKanbanUrl] });
      queryClientRef.invalidateQueries({ queryKey: [categoryCountsUrl] });
      queryClientRef.invalidateQueries({ queryKey: [categorizedLeadsUrl] });
      toast({ title: "Settings saved", description: "Your filter settings have been updated." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Lead AI category update mutation (for drag-and-drop)
  const updateLeadCategoryMutation = useMutation({
    mutationFn: async ({ leadId, aiCategory }: { leadId: string; aiCategory: AICategory }) => {
      return apiRequest("PATCH", `/api/crm/leads/${leadId}/ai-category`, { aiCategory });
    },
    onMutate: async ({ leadId, aiCategory }) => {
      // Cancel any outgoing refetches
      await queryClientRef.cancelQueries({ queryKey: [aiKanbanUrl] });
      
      // Snapshot the previous value
      const previousData = queryClientRef.getQueryData<AIKanbanResponse>([aiKanbanUrl]);
      
      // Optimistically update the cache
      if (previousData) {
        const newData = { ...previousData, columns: { ...previousData.columns } };
        let movedLead: Lead | undefined;
        
        // Find and remove the lead from its current category
        for (const categoryKey of Object.keys(newData.columns) as AICategory[]) {
          const column = newData.columns[categoryKey];
          if (column) {
            const leadIndex = column.leads.findIndex(l => l.id === leadId);
            if (leadIndex !== -1) {
              movedLead = column.leads[leadIndex];
              newData.columns[categoryKey] = {
                ...column,
                leads: column.leads.filter(l => l.id !== leadId),
                total: column.total - 1,
              };
              break;
            }
          }
        }
        
        // Add the lead to the target category
        if (movedLead && newData.columns[aiCategory]) {
          const updatedLead = { ...movedLead, aiCategory };
          newData.columns[aiCategory] = {
            ...newData.columns[aiCategory],
            leads: [updatedLead, ...newData.columns[aiCategory].leads],
            total: newData.columns[aiCategory].total + 1,
          };
        }
        
        queryClientRef.setQueryData([aiKanbanUrl], newData);
      }
      
      return { previousData };
    },
    onSuccess: () => {
      queryClientRef.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && (
          key.includes('/api/crm/leads') || 
          key.includes('/api/crm/analytics')
        );
      }});
      toast({ title: "Lead moved" });
    },
    onError: (error: any, _variables, context) => {
      // Rollback on error
      if (context?.previousData) {
        queryClientRef.setQueryData([aiKanbanUrl], context.previousData);
      }
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  // Handle lead drop on a category column
  const handleLeadDrop = (leadId: string, targetCategory: AICategory) => {
    updateLeadCategoryMutation.mutate({ leadId, aiCategory: targetCategory });
  };

  // Column drag-and-drop handlers
  const handleColumnDragStart = (e: React.DragEvent, categoryId: string) => {
    setDraggingColumnId(categoryId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', categoryId);
  };

  const handleColumnDragOver = (e: React.DragEvent, categoryId: string) => {
    e.preventDefault();
    if (draggingColumnId && draggingColumnId !== categoryId) {
      setDragOverColumnId(categoryId);
    }
  };

  const handleColumnDragLeave = () => {
    setDragOverColumnId(null);
  };

  const handleColumnDrop = (e: React.DragEvent, targetCategoryId: string) => {
    e.preventDefault();
    if (!draggingColumnId || draggingColumnId === targetCategoryId) {
      setDraggingColumnId(null);
      setDragOverColumnId(null);
      return;
    }

    const currentOrder = orderedCategories.map(c => c.id) as string[];
    const fromIndex = currentOrder.indexOf(draggingColumnId);
    const toIndex = currentOrder.indexOf(targetCategoryId);
    
    if (fromIndex !== -1 && toIndex !== -1) {
      const newOrder = [...currentOrder];
      newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, draggingColumnId);
      updateColumnOrderMutation.mutate(newOrder);
    }
    
    setDraggingColumnId(null);
    setDragOverColumnId(null);
  };

  const handleColumnDragEnd = () => {
    setDraggingColumnId(null);
    setDragOverColumnId(null);
  };

  const updateStageColorMutation = useMutation({
    mutationFn: async ({ stageId, color }: { stageId: string; color: string }) => {
      return apiRequest("PATCH", `/api/crm/stages/${stageId}`, { color });
    },
    onSuccess: () => {
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/stages"] });
      toast({ title: "Color updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const leadsQueryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (sourceFilter !== "all") {
      params.set("sourceType", sourceFilter);
    }
    if (selectedSourceId !== "all") {
      params.set("sourceId", selectedSourceId);
    }
    return params.toString();
  }, [sourceFilter, selectedSourceId]);

  const leadsUrl = leadsQueryParams ? `/api/crm/leads?${leadsQueryParams}` : "/api/crm/leads";
  
  const { data: leads = [], isLoading: leadsLoading } = useQuery<Lead[]>({
    queryKey: [leadsUrl],
  });

  // AI Category counts for the new CRM view
  const categoryCountsUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (sourceFilter !== "all") {
      params.set("sourceType", sourceFilter);
    }
    if (selectedSourceId !== "all") {
      params.set("sourceId", selectedSourceId);
    }
    return `/api/crm/leads/category-counts${params.toString() ? '?' + params.toString() : ''}`;
  }, [sourceFilter, selectedSourceId]);

  const { data: categoryCounts, isLoading: categoryCountsLoading } = useQuery<CategoryCounts>({
    queryKey: [categoryCountsUrl],
  });

  // AI Kanban query - fetch all 6 categories with leads for Kanban view
  const aiKanbanUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (sourceFilter !== "all") {
      params.set("sourceType", sourceFilter);
    }
    if (selectedSourceId !== "all") {
      params.set("sourceId", selectedSourceId);
    }
    params.set("limit", "20");
    return `/api/crm/leads/ai-kanban?${params.toString()}`;
  }, [sourceFilter, selectedSourceId]);

  const { data: aiKanbanData, isLoading: aiKanbanLoading } = useQuery<AIKanbanResponse>({
    queryKey: [aiKanbanUrl],
    enabled: viewMode === "kanban",
  });

  // Paginated categorized leads
  const categorizedLeadsUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (aiCategoryFilter !== "all") {
      params.set("aiCategory", aiCategoryFilter);
    }
    if (sourceFilter !== "all") {
      params.set("sourceType", sourceFilter);
    }
    if (selectedSourceId !== "all") {
      params.set("sourceId", selectedSourceId);
    }
    if (searchQuery) {
      params.set("search", searchQuery);
    }
    params.set("sortBy", sortBy);
    params.set("limit", LEADS_PER_PAGE.toString());
    params.set("offset", "0");
    return `/api/crm/leads/categorized?${params.toString()}`;
  }, [aiCategoryFilter, sourceFilter, selectedSourceId, searchQuery, sortBy, LEADS_PER_PAGE]);

  const { data: categorizedLeadsData, isLoading: categorizedLeadsLoading } = useQuery<PaginatedLeadsResponse>({
    queryKey: [categorizedLeadsUrl],
  });

  // Update loaded leads when data changes
  useEffect(() => {
    if (categorizedLeadsData) {
      setLoadedLeads(categorizedLeadsData.leads);
      setHasMore(categorizedLeadsData.hasMore);
      setTotalLeads(categorizedLeadsData.total);
    }
  }, [categorizedLeadsData]);

  // Load more function for infinite scroll
  const loadMoreMutation = useMutation({
    mutationFn: async () => {
      const params = new URLSearchParams();
      if (aiCategoryFilter !== "all") {
        params.set("aiCategory", aiCategoryFilter);
      }
      if (sourceFilter !== "all") {
        params.set("sourceType", sourceFilter);
      }
      if (selectedSourceId !== "all") {
        params.set("sourceId", selectedSourceId);
      }
      if (searchQuery) {
        params.set("search", searchQuery);
      }
      params.set("sortBy", sortBy);
      params.set("limit", LEADS_PER_PAGE.toString());
      params.set("offset", loadedLeads.length.toString());
      
      const response = await apiRequest("GET", `/api/crm/leads/categorized?${params.toString()}`);
      return response.json() as Promise<PaginatedLeadsResponse>;
    },
    onSuccess: (data) => {
      setLoadedLeads(prev => [...prev, ...data.leads]);
      setHasMore(data.hasMore);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const loadMore = () => {
    if (!hasMore || loadMoreMutation.isPending) return;
    loadMoreMutation.mutate();
  };

  const { data: campaigns = [] } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const campaignMap = useMemo(() => {
    const map = new Map<string, string>();
    campaigns.forEach(c => map.set(c.id, c.name));
    return map;
  }, [campaigns]);

  const { data: syncConfigs = [] } = useQuery<GoogleSheetsSyncConfig[]>({
    queryKey: ["/api/crm-sync/configs"],
  });

  const campaignSheetMap = useMemo(() => {
    const map = new Map<string, GoogleSheetsSyncConfig>();
    syncConfigs.forEach(cfg => {
      if (cfg.campaignId) {
        map.set(cfg.campaignId, cfg);
      }
    });
    return map;
  }, [syncConfigs]);

  const sheetConfigMap = useMemo(() => {
    const map = new Map<string, GoogleSheetsSyncConfig>();
    syncConfigs.forEach(cfg => {
      if (cfg.spreadsheetId) {
        map.set(cfg.spreadsheetId, cfg);
      }
    });
    return map;
  }, [syncConfigs]);

  const getLeadSheetInfo = (lead: Lead): LeadSheetInfo | null => {
    let spreadsheetId = lead.googleSheetId;
    let rowIndex = lead.googleSheetRowIndex;
    let config: GoogleSheetsSyncConfig | undefined;

    if (spreadsheetId) {
      config = sheetConfigMap.get(spreadsheetId);
    } else if (lead.campaignId && campaignSheetMap.has(lead.campaignId)) {
      config = campaignSheetMap.get(lead.campaignId);
      if (config) {
        spreadsheetId = config.spreadsheetId;
      }
    }

    if (!spreadsheetId) return null;

    return {
      spreadsheetId,
      spreadsheetName: config?.spreadsheetName || "Google Sheet",
      sheetTabName: config?.sheetTabName || undefined,
      rowIndex: rowIndex || null,
      url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    };
  };

  const { data: crmAppointments = [] } = useQuery<Array<{
    id: string;
    callId?: string | null;
    contactName?: string | null;
    contactPhone: string;
    appointmentDate: string;
    appointmentTime?: string | null;
    serviceName?: string | null;
    status?: string;
    googleCalendarEventId?: string | null;
    createdAt?: string;
  }>>({
    queryKey: ["/api/sales-team/site-visits/all"],
    refetchInterval: 30000,
  });

  const { data: googleCalendarStatus } = useQuery<{ connected: boolean; email?: string }>({
    queryKey: ["/api/google-calendar/status"],
  });

  const appointmentsByPhoneMap = useMemo(() => {
    const map = new Map<string, Array<(typeof crmAppointments)[number]>>();
    const normalizePhone = (p?: string | null) => {
      const digits = String(p || "").replace(/\D/g, "");
      return digits.length > 10 ? digits.slice(-10) : digits;
    };
    crmAppointments.forEach((apt) => {
      const key = normalizePhone(apt.contactPhone);
      if (!key) return;
      const list = map.get(key) || [];
      list.push(apt);
      map.set(key, list);
    });
    return map;
  }, [crmAppointments]);

  const getLeadAppointmentInfo = (lead: Lead): LeadAppointmentInfo | null => {
    const digits = String(lead.phone || "").replace(/\D/g, "");
    const phoneKey = digits.length > 10 ? digits.slice(-10) : digits;
    const candidates = phoneKey ? appointmentsByPhoneMap.get(phoneKey) || [] : [];

    const leadDateOnly = lead.appointmentDate ? String(lead.appointmentDate).split("T")[0] : null;
    const leadFullName = [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim().toLowerCase();
    const leadCreatedMs = new Date(lead.createdAt || 0).getTime();

    let matched: (typeof crmAppointments)[number] | undefined;

    if (candidates.length > 0) {
      if (leadDateOnly) {
        matched = candidates.find((c) => String(c.appointmentDate).split("T")[0] === leadDateOnly);
      }

      if (!matched && leadFullName && !leadFullName.includes("dpdp")) {
        matched = candidates.find((c) => {
          const aptName = (c.contactName || "").trim().toLowerCase();
          return aptName && (aptName === leadFullName || aptName.includes(leadFullName) || leadFullName.includes(aptName));
        });
      }

      if (!matched && leadCreatedMs > 0) {
        let bestDiff = Infinity;
        for (const c of candidates) {
          const aptMs = new Date(c.createdAt || 0).getTime();
          const diff = Math.abs(aptMs - leadCreatedMs);
          if (diff <= 10 * 60 * 1000 && diff < bestDiff) {
            bestDiff = diff;
            matched = c;
          }
        }
      }

      if (!matched && !leadDateOnly) {
        matched = [...candidates].sort((a, b) => {
          const activeA = a.status !== "cancelled" && a.status !== "no_show" ? 1 : 0;
          const activeB = b.status !== "cancelled" && b.status !== "no_show" ? 1 : 0;
          if (activeA !== activeB) return activeB - activeA;
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        })[0];
      }
    }

    const rawDate = matched?.appointmentDate || lead.appointmentDate;
    if (!rawDate && !matched?.googleCalendarEventId) return null;

    let timeFromLead: string | null = null;
    if (!matched?.appointmentTime && lead.appointmentDate && lead.appointmentDate.includes("T")) {
      const parsed = new Date(lead.appointmentDate);
      if (!isNaN(parsed.getTime())) {
        timeFromLead = parsed.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
      }
    }

    const { calendarUrl, eventUrl } = buildGoogleCalendarUrls(
      rawDate,
      matched?.googleCalendarEventId || null,
      googleCalendarStatus?.email || null
    );

    return {
      id: matched?.id,
      appointmentDate: rawDate || "",
      appointmentTime: matched?.appointmentTime || timeFromLead,
      serviceName: matched?.serviceName || null,
      status: matched?.status,
      googleCalendarEventId: matched?.googleCalendarEventId || null,
      calendarUrl,
      eventUrl,
    };
  };

  // Automatically filter by campaign if passed in URL (?campaignId=... or ?sourceId=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const campaignParam = params.get("campaignId") || params.get("sourceId");
    if (campaignParam) {
      setSourceFilter("campaign");
      setSelectedSourceId(campaignParam);
    }
  }, []);

  const { data: incomingConnectionsResponse } = useQuery<{ connections: IncomingConnection[] }>({
    queryKey: ["/api/incoming-connections"],
  });
  const incomingConnections = incomingConnectionsResponse?.connections || [];

  // Backfill AI categories mutation
  const backfillCategoriesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/crm/leads/backfill-categories");
      return response.json();
    },
    onSuccess: (data: { updated: number; total: number }) => {
      queryClientRef.invalidateQueries({ queryKey: [categoryCountsUrl] });
      queryClientRef.invalidateQueries({ queryKey: [aiKanbanUrl] });
      queryClientRef.invalidateQueries({ queryKey: [categorizedLeadsUrl] });
      toast({ 
        title: "Categories Updated", 
        description: `Categorized ${data.updated} of ${data.total} leads` 
      });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateLeadStageMutation = useMutation({
    mutationFn: async ({ leadId, stage, stageId }: { leadId: string; stage: string; stageId: string }) => {
      return apiRequest("PATCH", `/api/crm/leads/${leadId}`, { stage, stageId });
    },
    onSuccess: () => {
      queryClientRef.invalidateQueries({ queryKey: [leadsUrl] });
      toast({ title: "Lead moved" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const bulkUpdateCategoryMutation = useMutation({
    mutationFn: async ({ leadIds, aiCategory }: { leadIds: string[]; aiCategory: AICategory }) => {
      return apiRequest("POST", "/api/crm/leads/bulk/ai-category", { ids: leadIds, aiCategory });
    },
    onSuccess: (_, variables) => {
      queryClientRef.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && (
          key.includes('/api/crm/leads') || 
          key.includes('/api/crm/analytics')
        );
      }});
      toast({ title: `${variables.leadIds.length} leads moved` });
      clearSelection();
      setBulkStageDialogOpen(false);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const bulkAddTagMutation = useMutation({
    mutationFn: async ({ leadIds, tag }: { leadIds: string[]; tag: string }) => {
      return apiRequest("POST", "/api/crm/leads/bulk/tags", { ids: leadIds, tags: [tag] });
    },
    onSuccess: (_, variables) => {
      queryClientRef.invalidateQueries({ queryKey: [leadsUrl] });
      queryClientRef.invalidateQueries({ queryKey: ["/api/crm/tags"] });
      toast({ title: `Tag added to ${variables.leadIds.length} leads` });
      clearSelection();
      setBulkTagDialogOpen(false);
      setNewTagInput("");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (leadIds: string[]) => {
      return apiRequest("POST", "/api/crm/leads/bulk/delete", { ids: leadIds });
    },
    onSuccess: (_, leadIds) => {
      queryClientRef.invalidateQueries({ queryKey: [leadsUrl] });
      toast({ title: `${leadIds.length} leads deleted` });
      clearSelection();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleExportCSV = async () => {
    try {
      const { AuthStorage } = await import("@/lib/auth-storage");
      const headers: Record<string, string> = {};
      const authHeader = AuthStorage.getAuthHeader();
      if (authHeader) {
        headers["Authorization"] = authHeader;
      }
      
      const response = await fetch("/api/crm/export/csv", {
        method: "GET",
        credentials: "include",
        headers,
      });
      if (!response.ok) {
        throw new Error("Export failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `leads-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast({ title: "Export complete" });
    } catch (error) {
      toast({ title: "Export failed", variant: "destructive" });
    }
  };

  const filteredLeads = useMemo(() => {
    let result = [...leads];

    // Filter by AI category card selection
    if (aiCategoryFilter !== "all") {
      result = result.filter(lead => lead.aiCategory === aiCategoryFilter);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(lead => 
        lead.phone.toLowerCase().includes(query) ||
        (lead.firstName?.toLowerCase().includes(query)) ||
        (lead.lastName?.toLowerCase().includes(query)) ||
        (lead.email?.toLowerCase().includes(query)) ||
        (lead.tags?.some(tag => tag.toLowerCase().includes(query)))
      );
    }

    // Filter by tag
    if (tagFilter !== "all") {
      result = result.filter(lead => lead.tags?.includes(tagFilter));
    }

    if (sourceFilter === "campaign") {
      result = result.filter(lead => lead.sourceType === "campaign");
      if (selectedSourceId !== "all") {
        result = result.filter(lead => lead.campaignId === selectedSourceId);
      }
    } else if (sourceFilter === "incoming") {
      result = result.filter(lead => lead.sourceType === "incoming");
      if (selectedSourceId !== "all") {
        result = result.filter(lead => lead.incomingConnectionId === selectedSourceId);
      }
    }

    if (sortBy === "newest") {
      result.sort((a, b) => new Date(b.lastCallAt || b.updatedAt || b.createdAt).getTime() - new Date(a.lastCallAt || a.updatedAt || a.createdAt).getTime());
    } else if (sortBy === "oldest") {
      result.sort((a, b) => new Date(a.lastCallAt || a.updatedAt || a.createdAt).getTime() - new Date(b.lastCallAt || b.updatedAt || b.createdAt).getTime());
    } else if (sortBy === "score-high") {
      result.sort((a, b) => (b.leadScore || 0) - (a.leadScore || 0));
    } else if (sortBy === "score-low") {
      result.sort((a, b) => (a.leadScore || 0) - (b.leadScore || 0));
    }

    return result;
  }, [leads, searchQuery, sourceFilter, selectedSourceId, sortBy, tagFilter, aiCategoryFilter]);

  const leadsByStage = useMemo(() => {
    const result: Record<string, Lead[]> = {};
    stages.forEach(stage => {
      const stageSlug = stage.name.toLowerCase().replace(/\s+/g, "_").replace(/_lead$/, "").replace(/_booked$/, "").replace(/^needs_/, "");
      let stageLeads = filteredLeads.filter(lead => {
        const leadStageSlug = lead.stage.toLowerCase().replace(/\s+/g, "_");
        return lead.stageId === stage.id || leadStageSlug === stageSlug || lead.stage === stage.name;
      });
      
      const columnSort = columnSorts[stage.id];
      if (columnSort === "score") {
        stageLeads.sort((a, b) => (b.leadScore || 0) - (a.leadScore || 0));
      } else if (columnSort === "date") {
        stageLeads.sort((a, b) => new Date(b.lastCallAt || b.updatedAt || b.createdAt).getTime() - new Date(a.lastCallAt || a.updatedAt || a.createdAt).getTime());
      }
      
      result[stage.id] = stageLeads;
    });
    return result;
  }, [stages, filteredLeads, columnSorts]);

  const sortedStages = useMemo(() => {
    return [...stages].sort((a, b) => a.order - b.order);
  }, [stages]);

  const handleDrop = (leadId: string, newStage: string, newStageId: string) => {
    updateLeadStageMutation.mutate({ leadId, stage: newStage, stageId: newStageId });
  };

  const handleColumnSort = (stageId: string, sortType: "score" | "date") => {
    setColumnSorts(prev => ({ ...prev, [stageId]: sortType }));
    toast({ title: `Sorted by ${sortType === "score" ? "score" : "date"}` });
  };

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / LEADS_PER_PAGE));
  
  useEffect(() => {
    if (listPage > totalPages) {
      setListPage(totalPages);
    }
  }, [totalPages, listPage]);

  useEffect(() => {
    setListPage(1);
  }, [searchQuery, sourceFilter, selectedSourceId]);

  const paginatedLeads = useMemo(() => {
    const startIndex = (listPage - 1) * LEADS_PER_PAGE;
    return filteredLeads.slice(startIndex, startIndex + LEADS_PER_PAGE);
  }, [filteredLeads, listPage, LEADS_PER_PAGE]);

  const isLoading = stagesLoading || leadsLoading;

  return (
    <div className="flex flex-col h-full bg-background" data-testid="crm-page">
      <div className="bg-gradient-to-r from-primary/5 via-primary/3 to-transparent border-b">
        <div className="px-6 py-4 space-y-4">
          {/* Header Row - Title and Actions */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {whitelabelConfig?.logoUrl ? (
                <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-card border shadow-xs p-1.5 overflow-hidden shrink-0">
                  <img
                    src={whitelabelConfig.logoUrl}
                    alt={whitelabelConfig.businessName || "Clinic Logo"}
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              ) : (
                <div 
                  className="flex items-center justify-center w-12 h-12 rounded-2xl shrink-0"
                  style={{ backgroundColor: whitelabelConfig?.primaryColor ? `${whitelabelConfig.primaryColor}20` : undefined }}
                >
                  <Zap 
                    className="w-6 h-6" 
                    style={{ color: whitelabelConfig?.primaryColor || undefined }} 
                  />
                </div>
              )}
              <div>
                <h1 className="text-xl font-semibold">
                  {whitelabelConfig?.businessName || t("crmPage.title")}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {whitelabelConfig?.tagline || t("crmPage.description")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={backfillCategoriesMutation.isPending}
                    data-testid="refresh-leads"
                    title="Refresh Options"
                  >
                    <RefreshCw className={`w-4 h-4 mr-1.5 ${backfillCategoriesMutation.isPending ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem 
                    onClick={() => {
                      queryClientRef.invalidateQueries({ predicate: (query) => {
                        const key = query.queryKey[0];
                        if (typeof key !== 'string') return false;
                        return key.startsWith('/api/crm/leads/');
                      }});
                    }}
                    data-testid="quick-refresh"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {t("crmPage.quickRefresh")}
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => backfillCategoriesMutation.mutate()}
                    data-testid="recategorize-leads"
                  >
                    <Zap className="w-4 h-4 mr-2" />
                    {t("crmPage.recategorizeAll")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleExportCSV} 
                data-testid="export-leads"
              >
                <Download className="w-4 h-4 mr-1.5" />
                {t("crmPage.export")}
              </Button>

              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setFilterSettingsOpen(true)} 
                data-testid="open-filter-settings"
              >
                <Settings className="w-4 h-4 mr-1.5" />
                {t("crmPage.settings")}
              </Button>
            </div>
          </div>

          {/* Main CRM Navigation Tabs Bar (Full Width, Smooth Horizontal Scroll with Next & Prev Controls) */}
          <div className="pt-2 border-t border-border/50">
            <div className="relative flex items-center gap-1.5 w-full">
              {/* Prev Button */}
              <button
                type="button"
                onClick={() => scrollNav("left")}
                disabled={!canScrollLeft}
                data-testid="crm-nav-prev"
                title="Scroll Previous Tabs"
                aria-label="Previous Tabs"
                className={`flex items-center justify-center w-8 h-9 rounded-lg border shrink-0 transition-all cursor-pointer ${
                  canScrollLeft
                    ? "bg-card hover:bg-muted text-foreground border-border shadow-xs hover:scale-105 active:scale-95"
                    : "opacity-30 cursor-not-allowed text-muted-foreground border-border/40 bg-card/40"
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Scrollable Tabs Container */}
              <div
                ref={navTabsRef}
                onWheel={(e) => {
                  if (navTabsRef.current && Math.abs(e.deltaX) < Math.abs(e.deltaY)) {
                    navTabsRef.current.scrollLeft += e.deltaY;
                  }
                }}
                className="flex items-center gap-2 overflow-x-auto scroll-smooth scrollbar-none flex-1 py-1 px-0.5"
                style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode("kanban")}
                  data-testid="view-kanban"
                  title={t("crmPage.kanbanView")}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "kanban"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card/60 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>Kanban Board</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  data-testid="view-list"
                  title={t("crmPage.listView")}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card/60 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <List className="w-3.5 h-3.5 shrink-0" />
                  <span>Leads List</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("analytics")}
                  data-testid="view-analytics"
                  title={t("crmPage.analyticsView")}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "analytics"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card/60 border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Analytics</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("integrations")}
                  data-testid="view-integrations"
                  title="Google Sheets & Calendar Sync"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "integrations"
                      ? "bg-emerald-600 text-white border-emerald-500 shadow-xs"
                      : "bg-emerald-500/5 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15"
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>Integrations & Sync</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode("sales_team");
                    setSalesBannerDismissed(true);
                  }}
                  data-testid="view-sales-team"
                  title="Staff & Appointments"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "sales_team"
                      ? "bg-blue-600 text-white border-blue-500 shadow-xs"
                      : "bg-blue-500/5 border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/15"
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Staff & Appointments</span>
                  {unassignedVisitsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-white font-bold shrink-0">
                      {unassignedVisitsCount} New
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("whatsapp_ai")}
                  data-testid="view-whatsapp-ai"
                  title="2-Way WhatsApp AI Bot, Instagram/Facebook Lead Capture & AI Email Assistant"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "whatsapp_ai"
                      ? "bg-teal-600 text-white border-teal-500 shadow-xs"
                      : "bg-teal-500/5 border-teal-500/30 text-teal-600 dark:text-teal-400 hover:bg-teal-500/15"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp, Social & Email AI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("whitelabel")}
                  data-testid="view-whitelabel"
                  title={AuthStorage.getUser()?.role === "admin" ? "White-Label & Industry Setup" : "Clinic & Brand Customization"}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "whitelabel"
                      ? "bg-purple-600 text-white border-purple-500 shadow-xs"
                      : "bg-purple-500/5 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{AuthStorage.getUser()?.role === "admin" ? "White-Label & Industry" : "Brand Customization"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("support_tickets")}
                  data-testid="view-support-tickets"
                  title="Customer Support Tickets & AI Resolution Rate Dashboard"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "support_tickets"
                      ? "bg-amber-600 text-white border-amber-500 shadow-xs"
                      : "bg-amber-500/5 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15"
                  }`}
                >
                  <Headset className="w-3.5 h-3.5 shrink-0" />
                  <span>Support Tickets</span>
                  {openSupportTicketsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-red-500 text-white font-bold shrink-0">
                      {openSupportTicketsCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("marketing")}
                  data-testid="view-marketing"
                  title="Marketing, Video Scripts & Click-to-WhatsApp Ads Engine"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "marketing"
                      ? "bg-purple-600 text-white border-purple-500 shadow-xs"
                      : "bg-purple-500/5 border-purple-500/30 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15"
                  }`}
                >
                  <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                  <span>Marketing & Video Ads</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("compliance")}
                  data-testid="view-compliance"
                  title="India TRAI DND Scrubbing, Blacklist & DPDP 2023 Compliance"
                  className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                    viewMode === "compliance"
                      ? "bg-teal-600 text-white border-teal-500 shadow-xs"
                      : "bg-teal-500/5 border-teal-500/30 text-teal-600 dark:text-teal-400 hover:bg-teal-500/15"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>DND & Compliance</span>
                </button>
              </div>

              {/* Next Button */}
              <button
                type="button"
                onClick={() => scrollNav("right")}
                disabled={!canScrollRight}
                data-testid="crm-nav-next"
                title="Scroll Next Tabs"
                aria-label="Next Tabs"
                className={`flex items-center justify-center w-8 h-9 rounded-lg border shrink-0 transition-all cursor-pointer ${
                  canScrollRight
                    ? "bg-card hover:bg-muted text-foreground border-border shadow-xs hover:scale-105 active:scale-95"
                    : "opacity-30 cursor-not-allowed text-muted-foreground border-border/40 bg-card/40"
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stats Cards Row - Lead Counts by Category (Shown only on Lead Views) */}
          {(viewMode === "kanban" || viewMode === "list" || viewMode === "analytics") && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {/* All Leads Card */}
            <Card 
              className={`cursor-pointer transition-all hover-elevate ${aiCategoryFilter === "all" ? "ring-2 ring-primary bg-primary/5" : "bg-card/50"}`}
              onClick={() => {
                setAiCategoryFilter("all");
                setListPage(1);
              }}
              data-testid="filter-all"
            >
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-1">
                  <Zap className="w-4 h-4 text-primary" />
                  <span className="text-2xl font-bold">{categoryCounts?.total || 0}</span>
                </div>
                <p className="text-xs text-muted-foreground">{t("crmPage.allLeads")}</p>
              </CardContent>
            </Card>

            {/* Category Cards */}
            {orderedCategories.map((cat) => {
              const Icon = cat.icon;
              const count = categoryCounts?.counts?.[cat.id] || 0;
              const isSelected = aiCategoryFilter === cat.id;
              return (
                <Card 
                  key={cat.id}
                  className={`cursor-pointer transition-all hover-elevate ${isSelected ? "ring-2 ring-primary" : "bg-card/50"}`}
                  onClick={() => {
                    setAiCategoryFilter(cat.id);
                    setListPage(1);
                  }}
                  data-testid={`filter-${cat.id}`}
                  style={isSelected ? { backgroundColor: `${cat.color}15` } : undefined}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className="w-4 h-4" style={{ color: cat.color }} />
                      <span className="text-2xl font-bold">{count}</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{t(`crmPage.categories.${cat.id}`, { defaultValue: cat.label })}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          )}
        </div>
      </div>

      {/* Lead Search & Filter Bar (Only shown on Kanban / List views) */}
      {(viewMode === "kanban" || viewMode === "list") && (
      <div className="flex flex-wrap items-center gap-4 px-6 py-2.5 border-b bg-muted/30">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder={t("crmPage.searchPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-background"
            data-testid="search-leads-input"
          />
        </div>
        
        <Select 
          value={
            sourceFilter === "all" ? "all" :
            sourceFilter === "incoming" ? "incoming" :
            selectedSourceId !== "all" ? selectedSourceId : "all_campaigns"
          } 
          onValueChange={(val) => {
            if (val === "all") {
              setSourceFilter("all");
              setSelectedSourceId("all");
            } else if (val === "all_campaigns") {
              setSourceFilter("campaign");
              setSelectedSourceId("all");
            } else if (val === "incoming") {
              setSourceFilter("incoming");
              setSelectedSourceId("all");
            } else {
              setSourceFilter("campaign");
              setSelectedSourceId(val);
            }
          }}
        >
          <SelectTrigger className="w-56 bg-background" data-testid="campaign-source-filter">
            <SelectValue placeholder="All Campaigns & Sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              <div className="flex items-center gap-2">
                <Zap className="w-3.5 h-3.5 text-primary" />
                <span>All Campaigns & Sources</span>
              </div>
            </SelectItem>
            <SelectItem value="incoming">
              <div className="flex items-center gap-2">
                <PhoneIncoming className="w-3.5 h-3.5 text-emerald-500" />
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">📥 Inbound / Incoming Calls Only</span>
              </div>
            </SelectItem>
            <SelectItem value="all_campaigns">
              <div className="flex items-center gap-2">
                <Megaphone className="w-3.5 h-3.5 text-blue-500" />
                <span>All Outbound Campaigns ({campaigns.length})</span>
              </div>
            </SelectItem>
            {campaigns.length > 0 && (
              <>
                <Separator className="my-1" />
                <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Filter by Campaign:
                </div>
                {campaigns.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    <div className="flex items-center gap-2 max-w-[200px] truncate">
                      <Megaphone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{c.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </>
            )}

          </SelectContent>
        </Select>

        {/* Quick Google Sheets Toolbar Action */}
        {selectedSourceId !== "all" && campaignSheetMap.get(selectedSourceId) ? (
          <Button
            variant="outline"
            size="sm"
            className="h-10 text-xs gap-1.5 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 font-medium"
            onClick={() => {
              const cfg = campaignSheetMap.get(selectedSourceId);
              if (cfg) {
                window.open(`https://docs.google.com/spreadsheets/d/${cfg.spreadsheetId}/edit`, '_blank', 'noopener,noreferrer');
              }
            }}
            title="Open this campaign's connected Google Sheet in a new tab"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden sm:inline">Open Campaign Sheet</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </Button>
        ) : syncConfigs.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-10 text-xs gap-1.5 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                title="Open connected Google Sheets"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden md:inline">Google Sheets ({syncConfigs.length})</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Connected Google Sheets
              </div>
              {syncConfigs.map((cfg) => {
                const campName = cfg.campaignId ? campaignMap.get(cfg.campaignId) : null;
                return (
                  <DropdownMenuItem
                    key={cfg.id}
                    onClick={() => window.open(`https://docs.google.com/spreadsheets/d/${cfg.spreadsheetId}/edit`, '_blank', 'noopener,noreferrer')}
                    className="flex flex-col items-start gap-0.5 cursor-pointer py-2"
                  >
                    <div className="flex items-center gap-1.5 w-full font-medium text-xs">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate flex-1">{cfg.spreadsheetName || 'Untitled Sheet'}</span>
                      <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
                    </div>
                    {campName && (
                      <span className="text-[10px] text-muted-foreground pl-5 truncate max-w-full">
                        Campaign: {campName}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {allTags.length > 0 && (
          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="w-40 bg-background" data-testid="tag-filter">
              <Tag className="w-4 h-4 mr-2" />
              <SelectValue placeholder={t("crmPage.allTags")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("crmPage.allTags")}</SelectItem>
              {allTags.map(tag => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      )}

      {/* ── TOP NOTIFICATION ALERT BANNER FOR UNASSIGNED SITE VISITS ── */}
      {unassignedVisitsCount > 0 && viewMode !== "sales_team" && !salesBannerDismissed && (
        <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border-b border-amber-500/30 px-6 py-2.5 flex items-center justify-between text-xs animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-ping shrink-0" />
            <Bell className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-bold text-foreground">
              🚨 New Appointment Alert:
            </span>
            <span className="text-muted-foreground">
              <strong>{unassignedVisitsCount} appointment{unassignedVisitsCount > 1 ? 's' : ''}</strong> need staff assignment!
              {latestUnassignedVisit && (
                <span> (Latest: <strong className="text-foreground">{latestUnassignedVisit.contactName}</strong> for {latestUnassignedVisit.serviceName || 'Appointment'} on {latestUnassignedVisit.appointmentDate} at {latestUnassignedVisit.appointmentTime})</span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => setViewMode("sales_team")}
              className="h-7 text-xs px-2.5 bg-amber-600 hover:bg-amber-700 text-white gap-1 font-medium shadow-sm"
            >
              <UserCheck className="w-3.5 h-3.5" /> Assign Staff Now
            </Button>
            <button
              onClick={() => setSalesBannerDismissed(true)}
              className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted"
              title="Dismiss for now"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {selectedLeadIds.size > 0 && (
        <div className="flex items-center gap-3 px-6 py-2 border-b bg-primary/5">
          <div className="flex items-center gap-2">
            <Checkbox
              checked={selectedLeadIds.size === filteredLeads.length && filteredLeads.length > 0}
              onCheckedChange={selectAllLeads}
              data-testid="select-all-leads"
            />
            <span className="text-sm font-medium">{t("crmPage.selected", { count: selectedLeadIds.size })}</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkStageDialogOpen(true)}
              data-testid="bulk-change-stage"
            >
              <ArrowRightLeft className="w-4 h-4 mr-2" />
              {t("crmPage.moveToCategory")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBulkTagDialogOpen(true)}
              data-testid="bulk-add-tag"
            >
              <Tag className="w-4 h-4 mr-2" />
              {t("crmPage.addTag")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm(t("crmPage.deleteConfirm", { count: selectedLeadIds.size }))) {
                  bulkDeleteMutation.mutate(Array.from(selectedLeadIds));
                }
              }}
              className="text-destructive hover:text-destructive"
              data-testid="bulk-delete"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {t("crmPage.delete")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
              data-testid="clear-selection"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={bulkStageDialogOpen} onOpenChange={setBulkStageDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("crmPage.moveLeadsToCategory", { count: selectedLeadIds.size })}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2 py-4">
            {AI_CATEGORIES.map(cat => {
              const Icon = cat.icon;
              return (
                <Button
                  key={cat.id}
                  variant="outline"
                  className="justify-start"
                  onClick={() => bulkUpdateCategoryMutation.mutate({
                    leadIds: Array.from(selectedLeadIds),
                    aiCategory: cat.id,
                  })}
                  disabled={bulkUpdateCategoryMutation.isPending}
                  data-testid={`bulk-category-${cat.id}`}
                >
                  <Icon className="w-4 h-4 mr-2" style={{ color: cat.color }} />
                  {t(`crmPage.categories.${cat.id}`, { defaultValue: cat.label })}
                </Button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkTagDialogOpen} onOpenChange={setBulkTagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("crmPage.addTagToLeads", { count: selectedLeadIds.size })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex gap-2">
              <Input
                placeholder={t("crmPage.enterNewTag")}
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                data-testid="new-tag-input"
              />
              <Button
                onClick={() => newTagInput.trim() && bulkAddTagMutation.mutate({
                  leadIds: Array.from(selectedLeadIds),
                  tag: newTagInput.trim()
                })}
                disabled={!newTagInput.trim() || bulkAddTagMutation.isPending}
                data-testid="add-new-tag"
              >
                {t("crmPage.add")}
              </Button>
            </div>
            {allTags.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">{t("crmPage.orSelectExisting")}</p>
                <div className="flex flex-wrap gap-2">
                  {allTags.map(tag => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="cursor-pointer hover-elevate"
                      onClick={() => bulkAddTagMutation.mutate({
                        leadIds: Array.from(selectedLeadIds),
                        tag
                      })}
                      data-testid={`existing-tag-${tag}`}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <div className="flex-1 overflow-hidden">
        {viewMode === "compliance" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <ComplianceDndPanel />
            </div>
          </ScrollArea>
        ) : viewMode === "marketing" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <MarketingAdsPanel />
            </div>
          </ScrollArea>
        ) : viewMode === "support_tickets" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <SupportTicketsPanel />
            </div>
          </ScrollArea>
        ) : viewMode === "whitelabel" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <CRMWhiteLabelSettings />
            </div>
          </ScrollArea>
        ) : viewMode === "whatsapp_ai" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <WhatsAppAiBotPanel />
            </div>
          </ScrollArea>
        ) : viewMode === "sales_team" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <SalesTeamSiteVisits />
            </div>
          </ScrollArea>
        ) : viewMode === "integrations" ? (
          <ScrollArea className="h-full">
            <div className="p-6">
              <CRMIntegrationsDashboard />
            </div>
          </ScrollArea>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : viewMode === "analytics" ? (
          <ScrollArea className="h-full">
            <div className="p-6 space-y-6" data-testid="analytics-view">
              {/* Source-to-Sale ROI Funnel (independent, read-only) */}
              <SourceToSaleFunnel />
              {/* Weekly Owner Brief Controller (WhatsApp + Email) */}
              <WeeklyOwnerBriefPanel />
              {analyticsLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : analytics ? (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{t("crmPage.totalLeads")}</p>
                        <p className="text-2xl font-bold" data-testid="analytics-total-leads">{analytics.totalLeads}</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{t("crmPage.avgLeadScore")}</p>
                        <p className="text-2xl font-bold" data-testid="analytics-avg-score">{analytics.avgLeadScore?.toFixed(1) || '--'}</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{t("crmPage.fromCampaigns")}</p>
                        <p className="text-2xl font-bold" data-testid="analytics-campaign-leads">
                          {analytics.leadsBySource?.find(s => s.sourceType === 'campaign')?.count || 0}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{t("crmPage.fromIncoming")}</p>
                        <p className="text-2xl font-bold" data-testid="analytics-incoming-leads">
                          {analytics.leadsBySource?.find(s => s.sourceType === 'incoming')?.count || 0}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">{t("crmPage.leadsByCategory")}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {analytics.leadsByCategory?.map((item, index) => {
                            const cat = AI_CATEGORIES.find(c => c.id === item.category);
                            const Icon = cat?.icon;
                            return (
                              <div key={index} className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {Icon && <Icon className="w-4 h-4" style={{ color: cat?.color }} />}
                                  <span className="text-sm">{cat ? t(`crmPage.categories.${cat.id}`, { defaultValue: cat.label }) : item.category}</span>
                                </div>
                                <Badge variant="secondary">{item.count}</Badge>
                              </div>
                            );
                          }) || <p className="text-sm text-muted-foreground">{t("crmPage.noData")}</p>}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">{t("crmPage.sentimentBreakdown")}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          {analytics.sentimentBreakdown?.map((item, index) => (
                            <div key={index} className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {item.sentiment === 'positive' && <TrendingUp className="w-4 h-4 text-emerald-500" />}
                                {item.sentiment === 'negative' && <TrendingDown className="w-4 h-4 text-rose-500" />}
                                {item.sentiment === 'neutral' && <Minus className="w-4 h-4 text-muted-foreground" />}
                                <span className="text-sm capitalize">{item.sentiment ? t(`sentiment.${item.sentiment}`, { defaultValue: item.sentiment }) : t("crmPage.unknown")}</span>
                              </div>
                              <Badge variant="secondary">{item.count}</Badge>
                            </div>
                          )) || <p className="text-sm text-muted-foreground">{t("crmPage.noData")}</p>}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-20">
                  <BarChart3 className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t("crmPage.analyticsNotAvailable")}</p>
                </div>
              )}
            </div>
          </ScrollArea>
        ) : viewMode === "kanban" ? (
          <div className="flex gap-4 p-6 overflow-x-auto h-full">
            {aiKanbanLoading || preferencesLoading ? (
              <div className="flex items-center justify-center w-full py-20">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : aiKanbanData ? (
              <>
                {orderedCategories.map((cat) => {
                  const columnData = aiKanbanData.columns?.[cat.id];
                  const isHighlighted = aiCategoryFilter === "all" || aiCategoryFilter === cat.id;
                  const columnSort = categoryPreferences?.columnSortPreferences?.[cat.id];
                  
                  // Apply client-side filtering for search and tags
                  let columnLeads = [...(columnData?.leads || [])];
                  
                  // Filter by search query
                  if (searchQuery) {
                    const query = searchQuery.toLowerCase();
                    columnLeads = columnLeads.filter(lead => {
                      const phone = lead.phone?.toLowerCase() || '';
                      const firstName = lead.firstName?.toLowerCase() || '';
                      const lastName = lead.lastName?.toLowerCase() || '';
                      const email = lead.email?.toLowerCase() || '';
                      return phone.includes(query) ||
                        firstName.includes(query) ||
                        lastName.includes(query) ||
                        email.includes(query) ||
                        (lead.tags?.some(tag => tag.toLowerCase().includes(query)) ?? false);
                    });
                  }
                  
                  // Filter by tag
                  if (tagFilter !== "all") {
                    columnLeads = columnLeads.filter(lead => lead.tags?.includes(tagFilter));
                  }
                  
                  // Apply client-side sorting based on saved preference
                  switch (columnSort) {
                    case 'oldest':
                      columnLeads.sort((a, b) => new Date(a.lastCallAt || a.updatedAt || a.createdAt).getTime() - new Date(b.lastCallAt || b.updatedAt || b.createdAt).getTime());
                      break;
                    case 'score-high':
                      columnLeads.sort((a, b) => (b.leadScore || 0) - (a.leadScore || 0));
                      break;
                    case 'score-low':
                      columnLeads.sort((a, b) => (a.leadScore || 0) - (b.leadScore || 0));
                      break;
                    case 'newest':
                    default:
                      columnLeads.sort((a, b) => new Date(b.lastCallAt || b.updatedAt || b.createdAt).getTime() - new Date(a.lastCallAt || a.updatedAt || a.createdAt).getTime());
                      break;
                  }
                  
                  return (
                    <AIKanbanColumn
                      key={cat.id}
                      category={{ id: cat.id, label: cat.label, color: cat.color }}
                      leads={columnLeads}
                      total={columnData?.total || 0}
                      onLeadClick={setSelectedLead}
                      selectedLeadIds={selectedLeadIds}
                      onToggleSelect={toggleLeadSelection}
                      highlighted={isHighlighted}
                      sortBy={columnSort}
                      onSortChange={(sortBy) => updateColumnSortMutation.mutate({ categoryId: cat.id, sortBy })}
                      onColorChange={(color) => updateCategoryColorMutation.mutate({ categoryId: cat.id, color })}
                      onLeadDrop={handleLeadDrop}
                      isDragging={draggingColumnId === cat.id}
                      isDragOver={dragOverColumnId === cat.id}
                      onDragStart={(e) => handleColumnDragStart(e, cat.id)}
                      onDragOver={(e) => handleColumnDragOver(e, cat.id)}
                      onDragLeave={handleColumnDragLeave}
                      onDrop={(e) => handleColumnDrop(e, cat.id)}
                      onDragEnd={handleColumnDragEnd}
                      campaignMap={campaignMap}
                      getLeadSheetInfo={getLeadSheetInfo}
                      getLeadAppointmentInfo={getLeadAppointmentInfo}
                    />
                  );
                })}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center w-full py-20">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                  <Zap className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-medium mb-2">No Qualified Leads</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Leads will appear here when they're categorized by AI during calls.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col h-full">
            <ScrollArea className="flex-1">
              <div className="p-6 space-y-3">
                {paginatedLeads.map(lead => {
                  const leadStage = stages.find(s => s.id === lead.stageId);
                  return (
                    <ListViewCard 
                      key={lead.id} 
                      lead={lead} 
                      onClick={() => setSelectedLead(lead)} 
                      stageColor={leadStage?.color}
                      isSelected={selectedLeadIds.has(lead.id)}
                      onToggleSelect={toggleLeadSelection}
                      campaignName={lead.campaignId ? campaignMap.get(lead.campaignId) : null}
                      sheetInfo={getLeadSheetInfo(lead)}
                      appointmentInfo={getLeadAppointmentInfo(lead)}
                    />
                  );
                })}
                {filteredLeads.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20">
                    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Users className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-medium mb-2">No Leads Found</h3>
                    <p className="text-muted-foreground text-center max-w-md">
                      {searchQuery ? "Try adjusting your search criteria." : "Leads will appear here as campaigns run or calls come in."}
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-3 border-t bg-card" data-testid="pagination-controls">
                <span className="text-sm text-muted-foreground">
                  Showing {(listPage - 1) * LEADS_PER_PAGE + 1}-{Math.min(listPage * LEADS_PER_PAGE, filteredLeads.length)} of {filteredLeads.length} leads
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setListPage(p => Math.max(1, p - 1))}
                    disabled={listPage === 1}
                    data-testid="pagination-prev"
                  >
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (listPage <= 3) {
                        pageNum = i + 1;
                      } else if (listPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = listPage - 2 + i;
                      }
                      return (
                        <Button
                          key={pageNum}
                          variant={listPage === pageNum ? "secondary" : "ghost"}
                          size="sm"
                          className="w-8 h-8 p-0"
                          onClick={() => setListPage(pageNum)}
                          data-testid={`pagination-page-${pageNum}`}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setListPage(p => Math.min(totalPages, p + 1))}
                    disabled={listPage === totalPages}
                    data-testid="pagination-next"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <LeadDetailModal 
        lead={selectedLead} 
        open={!!selectedLead} 
        onClose={() => setSelectedLead(null)}
        stageColor={selectedLead ? stages.find(s => s.id === selectedLead.stageId)?.color : undefined}
        campaignName={selectedLead?.campaignId ? campaignMap.get(selectedLead.campaignId) : null}
        sheetInfo={selectedLead ? getLeadSheetInfo(selectedLead) : null}
        appointmentInfo={selectedLead ? getLeadAppointmentInfo(selectedLead) : null}
      />

      <Dialog open={colorSettingsOpen} onOpenChange={setColorSettingsOpen}>
        <DialogContent className="max-w-md" data-testid="color-settings-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Pipeline Stage Colors
            </DialogTitle>
            <DialogDescription>
              Choose a color for each stage. The color will be used for the column header gradient.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {sortedStages.map((stage) => (
              <div key={stage.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <div 
                    className="w-4 h-4 rounded-full border"
                    style={{ backgroundColor: stage.color }}
                  />
                  <span className="text-sm font-medium">{stage.name.replace(/_/g, " ")}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1 max-w-[200px] justify-end">
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      className={`w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${
                        stage.color.toLowerCase() === preset.hex.toLowerCase() 
                          ? "border-foreground scale-110" 
                          : "border-transparent hover:scale-105"
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      onClick={() => updateStageColorMutation.mutate({ stageId: stage.id, color: preset.hex })}
                      title={preset.name}
                      data-testid={`color-${stage.id}-${preset.name.toLowerCase()}`}
                    >
                      {stage.color.toLowerCase() === preset.hex.toLowerCase() && (
                        <Check className="w-3 h-3 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setColorSettingsOpen(false)} data-testid="close-color-settings">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CRM Filter Settings Dialog */}
      <CRMFilterSettingsDialog
        open={filterSettingsOpen}
        onOpenChange={setFilterSettingsOpen}
        categoryPreferences={categoryPreferences}
        stages={stages}
        onSave={(settings) => updateFilterSettingsMutation.mutate(settings)}
        isSaving={updateFilterSettingsMutation.isPending}
      />
    </div>
  );
}
