import {
  Inventory2Outlined, Autorenew, MoveDown, CleaningServices,
  FactCheckOutlined, Schedule, ErrorOutline,
} from '@mui/icons-material';

export const ACTION_META = {
  REGISTER_BIN:       { label: 'Registered',          color: '#22C55E' },
  START_LOADING:      { label: 'Loading started',      color: '#3B82F6' },
  COMPLETE_LOADING:   { label: 'Loading completed',    color: '#3B82F6' },
  START_UNLOADING:    { label: 'Unloading started',    color: '#F59E0B' },
  COMPLETE_UNLOADING: { label: 'Unloading completed',  color: '#F59E0B' },
  START_CLEANING:     { label: 'Cleaning started',     color: '#14B8A6' },
  COMPLETE_CLEANING:  { label: 'Cleaning completed',   color: '#14B8A6' },
  START_QA:           { label: 'QA started',           color: '#8B5CF6' },
  QA_PASSED:          { label: 'QA approved',          color: '#16A34A' },
  QA_FAILED:          { label: 'QA failed',            color: '#EF4444' },
  DEACTIVATE_BIN:     { label: 'Deactivated',          color: '#6B7280' },
};

export const SEVERITY_COLOR = {
  Critical: { bg: '#FFEBEE', text: '#C62828', dot: '#EF4444' },
  High:     { bg: '#FFF3E0', text: '#E65100', dot: '#F59E0B' },
  Warning:  { bg: '#FFFDE7', text: '#F57F17', dot: '#EAB308' },
  Info:     { bg: '#E3F2FD', text: '#1565C0', dot: '#3B82F6' },
};

export const KPI_DEFS = [
  { key: 'total_bins',            label: 'Total Active',      sublabel: 'All active bins',        icon: Inventory2Outlined,  color: '#0F4C81', filterStatus: null                    },
  { key: 'loading_in_progress',   label: 'Loading',           sublabel: 'In progress',            icon: Autorenew,           color: '#3B82F6', filterStatus: 'Loading_In_Progress'   },
  { key: 'unloading_in_progress', label: 'Unloading',         sublabel: 'In progress',            icon: MoveDown,            color: '#F59E0B', filterStatus: 'Unloading_In_Progress' },
  { key: 'cleaning_in_progress',  label: 'Cleaning',          sublabel: 'In progress',            icon: CleaningServices,    color: '#14B8A6', filterStatus: 'Cleaning_In_Progress'  },
  { key: 'qa_in_progress',        label: 'QA',                sublabel: 'In inspection',          icon: FactCheckOutlined,   color: '#8B5CF6', filterStatus: 'QA_In_Progress'        },
  { key: 'awaiting_loading',      label: 'Awaiting Loading',  sublabel: 'Ready for next cycle',   icon: Schedule,            color: '#2563EB', filterStatus: 'Awaiting_Loading'      },
  { key: 'awaiting_unloading',    label: 'Awaiting Unloading',sublabel: 'Pending unload',         icon: Schedule,            color: '#D97706', filterStatus: 'Awaiting_Unloading'    },
  { key: 'awaiting_cleaning',     label: 'Awaiting Cleaning', sublabel: 'Pending clean',          icon: Schedule,            color: '#0891B2', filterStatus: 'Awaiting_Cleaning'     },
  { key: 'awaiting_qa',           label: 'Awaiting QA',       sublabel: 'Pending inspection',     icon: Schedule,            color: '#7C3AED', filterStatus: 'Awaiting_QA'           },
  { key: 'qa_failed',             label: 'QA Failed',         sublabel: 'Requires review',        icon: ErrorOutline,        color: '#EF4444', filterStatus: 'QA_Failed'             },
];

export const IN_PROGRESS_STATUSES = new Set([
  'Loading_In_Progress', 'Unloading_In_Progress',
  'Cleaning_In_Progress', 'QA_In_Progress',
]);

export const EMPTY_MESSAGES = {
  'Loading_In_Progress':   'No bins are currently loading.',
  'Unloading_In_Progress': 'No bins are currently unloading.',
  'Cleaning_In_Progress':  'No bins are currently being cleaned.',
  'QA_In_Progress':        'No bins are currently under QA inspection.',
  'Awaiting_Loading':      'No bins are awaiting loading.',
  'Awaiting_Unloading':    'No bins are awaiting unloading.',
  'Awaiting_Cleaning':     'No bins are awaiting cleaning.',
  'Awaiting_QA':           'No bins are awaiting QA.',
  'QA_Failed':             'No bins have failed QA.',
};

export function fmtTime(ts) {
  if (!ts) return '\u2014';
  const d = new Date(ts);
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export function relTime(d) {
  if (!d) return '';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function fmtDur(m) {
  if (m == null) return '\u2014';
  const h = Math.floor(m / 60), r = m % 60;
  return h > 0 ? `${h}h ${r}m` : `${r}m`;
}

export function normalizeStatus(s) {
  return s ? String(s).trim().toLowerCase() : '';
}
