'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  Code2,
  Columns2,
  Copy,
  Download,
  Inbox,
  LayoutDashboard,
  Loader2,
  Moon,
  Palette,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ACCENT_PALETTES,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  DatePicker,
  DEFAULT_THEME_CONFIG,
  Dropdown,
  DropdownButtonLabel,
  FONT_FAMILIES,
  formatCssVariablesExport,
  Input,
  Modal,
  PageHeader,
  resolveThemeCssVariables,
  Select,
  StatCard,
  Tabs,
  type AccentPaletteId,
  type AnimationIntensity,
  type DataTableColumn,
  type DensityMode,
  type FontFamilyId,
  type ShadowIntensity,
  type SidebarStyle,
  type ThemeConfig,
  type VisualStyle,
} from '@dfbridge/ui';
import { useTheme } from '@/components/providers';

interface SampleRow {
  id: string;
  employee: string;
  department: string;
  status: 'Active' | 'Pending' | 'Review' | 'Blocked';
  score: number;
  updated: string;
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: 'EMP-104', employee: 'Aarav Kulkarni', department: 'Sales Operations', status: 'Active', score: 94, updated: '2026-12-18' },
  { id: 'EMP-118', employee: 'Meera Deshmukh', department: 'Quality Assurance', status: 'Review', score: 88, updated: '2026-12-17' },
  { id: 'EMP-129', employee: 'Rohan Nair', department: 'HR & Payroll', status: 'Pending', score: 79, updated: '2026-12-16' },
  { id: 'EMP-142', employee: 'Priya Sharma', department: 'Campaign Delivery', status: 'Blocked', score: 62, updated: '2026-12-15' },
];

const VISUAL_STYLES: Array<{ id: VisualStyle; label: string }> = [
  { id: 'neumorphism', label: 'Neumorphism' },
  { id: 'glassmorphism', label: 'Glassmorphism' },
  { id: 'minimal', label: 'Minimal Enterprise' },
  { id: 'soft-modern', label: 'Soft Modern' },
  { id: 'executive', label: 'Executive Slate & Amber' },
];

function PreviewCanvas({
  cfg,
  label,
  compactMode = false,
}: {
  cfg: ThemeConfig;
  label?: string;
  compactMode?: boolean;
}) {
  const vars = useMemo(() => resolveThemeCssVariables(cfg), [cfg]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sampleDate, setSampleDate] = useState('2026-12-18');
  const [activeTab, setActiveTab] = useState('overview');
  const [modalOpen, setModalOpen] = useState(false);

  const filteredRows = useMemo(() => {
    return SAMPLE_ROWS.filter((r) => {
      const matchSearch =
        !search.trim() ||
        r.employee.toLowerCase().includes(search.toLowerCase()) ||
        r.id.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [search, statusFilter]);

  const columns: DataTableColumn<SampleRow>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => <span className="font-mono text-[11px] text-[var(--ft-text-muted)]">{r.id}</span>,
    },
    {
      key: 'employee',
      header: 'Employee',
      sortable: true,
      sortValue: (r) => r.employee,
      render: (r) => <span className="font-semibold">{r.employee}</span>,
    },
    {
      key: 'department',
      header: 'Department',
      render: (r) => <span className="text-[var(--ft-text-muted)]">{r.department}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const variant =
          r.status === 'Active'
            ? 'success'
            : r.status === 'Review'
              ? 'accent'
              : r.status === 'Pending'
                ? 'warning'
                : 'danger';
        return <Badge variant={variant}>{r.status}</Badge>;
      },
    },
    {
      key: 'score',
      header: 'Score',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.score,
      render: (r) => <span className="font-semibold">{r.score}%</span>,
    },
  ];

  const isFloating = cfg.sidebarStyle === 'floating';

  return (
    <div
      data-theme={cfg.mode}
      style={{
        ...(vars as React.CSSProperties),
        background: 'var(--ft-canvas)',
        color: 'var(--ft-text)',
        fontFamily: 'var(--ft-font-body)',
        fontSize: 'var(--ft-font-size)',
        borderRadius: 'var(--ft-radius)',
      }}
      className="w-full min-w-0 overflow-hidden border border-[var(--ft-border-color)] p-3 sm:p-4 transition-all"
    >
      {label && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Badge variant={cfg.mode === 'dark' ? 'secondary' : 'accent'}>{label}</Badge>
          <span className="text-[11px] text-[var(--ft-text-muted)]">
            Sample Preview Data (isolated from production)
          </span>
        </div>
      )}

      {/* Mini Shell Preview: Left Floating Sidebar + Header + Content */}
      <div className={cnPreview(isFloating ? 'flex min-w-0 gap-3.5' : 'flex min-w-0 border border-[var(--ft-border-color)] overflow-hidden rounded-[var(--ft-radius)]')}>
        {!compactMode && (
          <div
            style={{
              background: 'var(--ft-sidebar-bg)',
              color: 'var(--ft-sidebar-text)',
              borderRadius: isFloating ? 'var(--ft-radius)' : '0px',
              border: isFloating ? 'var(--ft-card-border)' : 'none',
              boxShadow: isFloating ? 'var(--ft-card-shadow)' : 'none',
            }}
            className="hidden w-52 shrink-0 flex-col p-3 md:flex"
          >
            <div className="mb-3 flex items-center gap-2 border-b border-[var(--ft-border-color)] pb-2.5">
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="flex h-7 w-7 items-center justify-center bg-[var(--ft-primary)] text-[11px] font-bold text-[var(--ft-on-primary)]"
              >
                DF
              </div>
              <div className="text-xs font-bold">DemandFlow</div>
            </div>
            <div className="space-y-1 text-xs">
              <div
                style={{ borderRadius: 'var(--ft-radius-sm)' }}
                className="flex items-center gap-2 bg-[var(--ft-primary)] px-2.5 py-2 font-semibold text-[var(--ft-on-primary)]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Overview</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2 text-[var(--ft-sidebar-muted)]">
                <Users className="h-3.5 w-3.5" />
                <span>HRMS &amp; Payroll</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2 text-[var(--ft-sidebar-muted)]">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>Sales CRM</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-4">
          {/* Header & Breadcrumbs */}
          <div
            style={{
              background: 'var(--ft-surface)',
              borderRadius: isFloating ? 'var(--ft-radius)' : '0px',
              border: isFloating ? 'var(--ft-card-border)' : 'none',
              boxShadow: isFloating ? 'var(--ft-card-shadow)' : 'none',
            }}
            className="flex items-center justify-between gap-2 px-4 py-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[var(--ft-text-muted)]">Platform</span>
              <span className="text-[var(--ft-text-muted)]">/</span>
              <span className="font-bold">Component Preview</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="accent">Sample Mode</Badge>
              <Bell className="h-4 w-4 text-[var(--ft-text-muted)]" />
            </div>
          </div>

          <PageHeader
            title="Executive Operations Overview"
            subtitle="Live preview of all shared @dfbridge/ui components consuming --ft-* tokens"
            badge={<Badge variant="secondary">Neumorphism</Badge>}
            actions={
              <>
                <Dropdown
                  trigger={
                    <Button variant="outline" size="sm">
                      <DropdownButtonLabel label="Quick Actions" />
                    </Button>
                  }
                  items={[
                    { id: '1', label: 'Export Snapshot', icon: <Download className="h-3.5 w-3.5" />, onSelect: () => {} },
                    { id: '2', label: 'Open Modal', icon: <Sparkles className="h-3.5 w-3.5" />, onSelect: () => setModalOpen(true) },
                  ]}
                />
                <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                  Open Sample Modal
                </Button>
              </>
            }
          />

          {/* KPI StatCards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              label="Active Workforce"
              value="248"
              trend="+6.4%"
              trendVariant="success"
              subtext="vs last month"
              accentColor="accent"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Monthly Pipeline"
              value="$184,200"
              trend="On Target"
              trendVariant="secondary"
              subtext="Q4 Forecast"
              accentColor="secondary"
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              label="QA Qualification"
              value="92.8%"
              trend="+1.9%"
              trendVariant="info"
              subtext="Audit accuracy"
              accentColor="primary"
              icon={<Check className="h-5 w-5" />}
            />
          </div>

          {/* Tabs + Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={activeTab}
              onChange={setActiveTab}
              items={[
                { id: 'overview', label: 'Data & Forms' },
                { id: 'charts', label: 'Charts & Progress' },
                { id: 'states', label: 'System States' },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm">Primary</Button>
              <Button variant="secondary" size="sm">Secondary</Button>
              <Button variant="accent" size="sm">Accent</Button>
              <Button variant="outline" size="sm">Outline</Button>
              <Button variant="danger" size="sm">Danger</Button>
            </div>
          </div>

          {activeTab === 'overview' && (
            <div className="space-y-4">
              <Card>
                <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Search Employees"
                    placeholder="Filter sample rows..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    leftIcon={<Search className="h-3.5 w-3.5" />}
                  />
                  <Select
                    label="Status Filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    options={[
                      { value: 'ALL', label: 'All Statuses' },
                      { value: 'Active', label: 'Active' },
                      { value: 'Review', label: 'Review' },
                      { value: 'Pending', label: 'Pending' },
                      { value: 'Blocked', label: 'Blocked' },
                    ]}
                  />
                  <DatePicker
                    label="Effective Date"
                    value={sampleDate}
                    onChange={(v) => setSampleDate(v)}
                  />
                </CardContent>
              </Card>

              <DataTable rows={filteredRows} columns={columns} rowKey={(r) => r.id} />
            </div>
          )}

          {activeTab === 'charts' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Weekly Throughput (Sample)</CardTitle>
                    <CardDescription>Consumes --ft-primary, --ft-secondary, --ft-accent</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex h-36 items-end justify-between gap-2 pt-4">
                    {[62, 78, 54, 91, 84, 96, 73].map((val, idx) => (
                      <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                        <div
                          style={{
                            height: `${val}%`,
                            borderRadius: 'var(--ft-radius-sm)',
                            background:
                              idx === 5
                                ? 'var(--ft-secondary)'
                                : idx % 2 === 0
                                  ? 'var(--ft-primary)'
                                  : 'var(--ft-accent)',
                          }}
                          className="w-full transition-all"
                        />
                        <span className="text-[10px] text-[var(--ft-text-muted)]">D{idx + 1}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Department Targets &amp; Notifications</CardTitle>
                    <CardDescription>Progress bars &amp; alert badges</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: 'Sales Pipeline', pct: 82, color: 'var(--ft-accent)' },
                    { label: 'QA SLA Compliance', pct: 94, color: 'var(--ft-primary)' },
                    { label: 'Payroll Readiness', pct: 68, color: 'var(--ft-secondary)' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold">{item.label}</span>
                        <span className="text-[var(--ft-text-muted)]">{item.pct}%</span>
                      </div>
                      <div
                        style={{
                          background: 'var(--ft-input-bg)',
                          boxShadow: 'var(--ft-inset-shadow)',
                        }}
                        className="h-2.5 w-full overflow-hidden rounded-full"
                      >
                        <div
                          style={{ width: `${item.pct}%`, background: item.color }}
                          className="h-full rounded-full transition-all"
                        />
                      </div>
                    </div>
                  ))}

                  <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--ft-border-color)] bg-[var(--ft-info-soft)] px-3 py-2 text-xs">
                    <span className="font-semibold text-[var(--ft-info)]">
                      Sample Notification: Shift policy updated
                    </span>
                    <Badge variant="info">New</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'states' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card className="flex flex-col items-center justify-center p-6 text-center">
                <Loader2 className="mb-2 h-5 w-5 animate-spin text-[var(--ft-accent)]" />
                <div className="text-xs font-semibold">Loading State</div>
                <div className="mt-1 text-[11px] text-[var(--ft-text-muted)]">Fetching records...</div>
              </Card>
              <Card className="flex flex-col items-center justify-center border border-dashed border-[var(--ft-border-color)] p-6 text-center">
                <Inbox className="mb-2 h-5 w-5 text-[var(--ft-text-muted)]" />
                <div className="text-xs font-semibold">Empty State</div>
                <div className="mt-1 text-[11px] text-[var(--ft-text-muted)]">No matching items</div>
              </Card>
              <Card className="flex flex-col items-center justify-center border border-[var(--ft-danger)]/40 bg-[var(--ft-danger-soft)] p-6 text-center">
                <AlertTriangle className="mb-2 h-5 w-5 text-[var(--ft-danger)]" />
                <div className="text-xs font-semibold text-[var(--ft-danger)]">Error State</div>
                <div className="mt-1 text-[11px] text-[var(--ft-danger)]">Connection timed out</div>
              </Card>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Sample Neumorphic Modal"
        description="Dialog surface inherits --ft-surface, --ft-radius, and --ft-card-shadow."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="accent" size="sm" onClick={() => setModalOpen(false)}>
              Confirm Preview
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs text-[var(--ft-text-muted)]">
          <p>
            This modal is rendered using the shared <code>@dfbridge/ui</code> Modal component and
            adapts automatically to Light, Dark, Glassmorphism, and Minimal presets.
          </p>
          <Input label="Sample Input inside Modal" placeholder="Type to test inset shadow..." />
        </div>
      </Modal>
    </div>
  );
}

function cnPreview(...parts: Array<string | false | undefined>) {
  return parts.filter(Boolean).join(' ');
}

export default function ThemeStudioPage() {
  const { config, updateConfig, saveConfig, resetConfig } = useTheme();
  const [compareMode, setCompareMode] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [copied, setCopied] = useState(false);

  const exportedCss = useMemo(() => formatCssVariablesExport(config), [config]);

  const handleSave = () => {
    saveConfig(config);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedCss);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[var(--ft-canvas)] p-3 text-[var(--ft-text)] sm:p-4 lg:p-6">
      <div className="mx-auto w-full max-w-[1600px] min-w-0 space-y-5">
        <PageHeader
          title="DemandFlow Bridge 2.0 — Theme Studio"
          subtitle="Interactive design system workbench. Default theme: Neumorphism Light."
          badge={<Badge variant="accent">{config.style} • {config.mode}</Badge>}
          actions={
            <>
              <Link href="/dashboard">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to App
                </Button>
              </Link>
              <Button
                variant={compareMode ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setCompareMode((c) => !c)}
              >
                <Columns2 className="h-3.5 w-3.5" />
                {compareMode ? 'Single Preview' : 'Compare Light vs Dark'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setExportOpen(true)}>
                <Code2 className="h-3.5 w-3.5" />
                Export CSS
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  resetConfig();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset Defaults
              </Button>
              <Button variant="primary" size="sm" onClick={handleSave}>
                <Save className="h-3.5 w-3.5" />
                {savedToast ? 'Saved to Browser!' : 'Save Selected Theme'}
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Controls Panel */}
          <Card className="xl:col-span-3 h-fit min-w-0">
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-[var(--ft-accent)]" />
                  Theme Controls
                </CardTitle>
                <CardDescription>Changes apply live across all components</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Mode */}
              <div>
                <div className="mb-1.5 text-xs font-semibold">Theme Mode</div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant={config.mode === 'light' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => updateConfig({ mode: 'light' })}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    Light
                  </Button>
                  <Button
                    variant={config.mode === 'dark' ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => updateConfig({ mode: 'dark' })}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    Dark
                  </Button>
                </div>
              </div>

              <Select
                label="Visual Style"
                value={config.style}
                onChange={(e) => updateConfig({ style: e.target.value as VisualStyle })}
                options={VISUAL_STYLES.map((s) => ({ value: s.id, label: s.label }))}
              />

              <Select
                label="Accent Palette"
                value={config.palette}
                onChange={(e) => updateConfig({ palette: e.target.value as AccentPaletteId })}
                options={Object.entries(ACCENT_PALETTES).map(([id, p]) => ({
                  value: id,
                  label: p.label,
                }))}
              />

              <Select
                label="Typography"
                value={config.font}
                onChange={(e) => updateConfig({ font: e.target.value as FontFamilyId })}
                options={Object.entries(FONT_FAMILIES).map(([id, f]) => ({
                  value: id,
                  label: f.label,
                }))}
              />

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold">
                  <span>Base Font Size</span>
                  <span className="font-mono text-[var(--ft-accent)]">{config.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={22}
                  step={1}
                  value={config.fontSize}
                  onChange={(e) => updateConfig({ fontSize: Number(e.target.value) })}
                  className="w-full accent-[var(--ft-accent)]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold">
                  <span>Border Radius</span>
                  <span className="font-mono text-[var(--ft-accent)]">{config.borderRadius}px</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={24}
                  step={2}
                  value={config.borderRadius}
                  onChange={(e) => updateConfig({ borderRadius: Number(e.target.value) })}
                  className="w-full accent-[var(--ft-accent)]"
                />
              </div>

              <Select
                label="Card Shadows"
                value={config.shadowIntensity}
                onChange={(e) =>
                  updateConfig({ shadowIntensity: e.target.value as ShadowIntensity })
                }
                options={[
                  { value: 'subtle', label: 'Subtle' },
                  { value: 'standard', label: 'Standard (Default)' },
                  { value: 'elevated', label: 'Elevated' },
                ]}
              />

              <Select
                label="Sidebar Style"
                value={config.sidebarStyle}
                onChange={(e) => updateConfig({ sidebarStyle: e.target.value as SidebarStyle })}
                options={[
                  { value: 'floating', label: 'Left Floating Sidebar' },
                  { value: 'docked', label: 'Docked Full-Height' },
                ]}
              />

              <Select
                label="Animation Intensity"
                value={config.animationIntensity}
                onChange={(e) =>
                  updateConfig({ animationIntensity: e.target.value as AnimationIntensity })
                }
                options={[
                  { value: 'elastic', label: 'Elastic Spring (Default)' },
                  { value: 'smooth', label: 'Smooth Ease' },
                  { value: 'reduced', label: 'Reduced Motion' },
                ]}
              />

              <Select
                label="Component Spacing"
                value={config.density}
                onChange={(e) => updateConfig({ density: e.target.value as DensityMode })}
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'comfortable', label: 'Comfortable (Default)' },
                  { value: 'spacious', label: 'Spacious' },
                ]}
              />

              <div className="rounded-xl border border-[var(--ft-border-color)] bg-[var(--ft-primary-soft)] p-3 text-[11px] text-[var(--ft-text-muted)]">
                Default Preset: <strong>{DEFAULT_THEME_CONFIG.style}</strong> ({DEFAULT_THEME_CONFIG.mode}), Manrope {DEFAULT_THEME_CONFIG.fontSize}px, {DEFAULT_THEME_CONFIG.borderRadius}px radius.
              </div>
            </CardContent>
          </Card>

          {/* Live Component Preview Area */}
          <div className="xl:col-span-9 min-w-0 space-y-4">
            {compareMode ? (
              <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
                <PreviewCanvas
                  cfg={{ ...config, mode: 'light' }}
                  label="Neumorphism Light"
                  compactMode
                />
                <PreviewCanvas
                  cfg={{ ...config, mode: 'dark' }}
                  label="Neumorphism Dark"
                  compactMode
                />
              </div>
            ) : (
              <PreviewCanvas
                cfg={config}
                label={`Live Preview — ${config.style} (${config.mode})`}
              />
            )}
          </div>
        </div>
      </div>

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export CSS Variables"
        description="Generated CSS tokens for the active Theme Studio configuration."
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setExportOpen(false)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={handleCopy}>
              <Copy className="h-3.5 w-3.5" />
              {copied ? 'Copied!' : 'Copy CSS'}
            </Button>
          </>
        }
      >
        <pre
          style={{
            background: 'var(--ft-input-bg)',
            borderRadius: 'var(--ft-radius-sm)',
            boxShadow: 'var(--ft-inset-shadow)',
          }}
          className="max-h-96 overflow-auto border border-[var(--ft-border-color)] p-4 font-mono text-[11px] text-[var(--ft-text)]"
        >
          {exportedCss}
        </pre>
      </Modal>
    </div>
  );
}
