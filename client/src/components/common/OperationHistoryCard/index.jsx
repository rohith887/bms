import { useState, useEffect } from 'react';
import { Box, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import DownloadIcon from '@mui/icons-material/Download';
import MoveUpIcon from '@mui/icons-material/MoveUp';
import CleaningServicesIcon from '@mui/icons-material/CleaningServices';
import TaskAltIcon from '@mui/icons-material/TaskAlt';
import HistoryIcon from '@mui/icons-material/History';
import { COLORS, BORDER_RADIUS, SPACING, TYPOGRAPHY, SHADOWS } from '../../../theme/tokens';
import TimelineCard from '../TimelineCard';
import binService from '../../../services/binService';

const LOADING_CFG = { type: 'Loading', Icon: DownloadIcon, color: '#1976d2' };
const UNLOADING_CFG = { type: 'Unloading', Icon: MoveUpIcon, color: '#EF6C00' };
const CLEANING_CFG = { type: 'Cleaning', Icon: CleaningServicesIcon, color: '#00ACC1' };
const QA_CFG = { type: 'QA', Icon: TaskAltIcon, color: '#7B1FA2' };

const STAGE_ORDER = ['Loading', 'Unloading', 'Cleaning', 'QA'];

function fmt(d) {
  if (!d) return '\u2014';
  return (d.split('T')[0] || d.split(' ')[0]);
}

function item(config, operator, date, fields) {
  return { ...config, operator, date, fields };
}

export default function OperationHistoryCard({ bin, currentStatus, expanded: controlledExpanded, sx }) {
  const [qaResult, setQaResult] = useState(null);
  const [internalExpanded, setInternalExpanded] = useState(false);

  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  useEffect(() => {
    if (bin?.Bin_ID) {
      binService.getLastQaResult(bin.Bin_ID).then(r => {
        if (r.data?.data) setQaResult(r.data.data);
      }).catch(() => {});
    }
  }, [bin?.Bin_ID]);

  const timeline = (() => {
    if (!bin) return [];
    const items = [];

    if (bin.Loading_ID) {
      items.push(item(LOADING_CFG, bin.Loaded_By_Name, fmt(bin.Loading_Start_At), [
        ['Material', bin.Loading_Material_Name],
        ['Batch', bin.Batch_Number],
        ['Quantity', bin.Quantity_Loaded ? `${bin.Quantity_Loaded} ${bin.Unit_Of_Measure || ''}`.trim() : '\u2014'],
      ], 'completed'));
    }

    if (bin.Unloading_ID) {
      items.push(item(UNLOADING_CFG, bin.Unloaded_By_Name, fmt(bin.Unloading_Completed_At), [
        ['Material', bin.Loading_Material_Name],
        ['Batch', bin.Batch_Number],
        ['Condition', bin.Unloading_Condition],
      ], 'completed'));
    }

    if (bin.Cleaning_ID) {
      items.push(item(CLEANING_CFG, bin.Cleaned_By_Name, fmt(bin.Cleaning_Completed_At), [
        ['Material', bin.Loading_Material_Name],
        ['Batch', bin.Batch_Number],
      ], 'completed'));
    }

    if (qaResult) {
      items.push(item(QA_CFG, qaResult.qaInspectorName, fmt(qaResult.qaCompletedAt), [
        ['Result', qaResult.overallResult],
        ...(qaResult.failureReason ? [['Reason', qaResult.failureReason]] : []),
      ], 'completed'));
    }

    return items;
  })();

  const completedStages = timeline.map(t => t.type);
  const currentStageName = currentStatus
    ? STAGE_ORDER.find(s => currentStatus.toLowerCase().includes(s.toLowerCase()))
    : null;

  if (timeline.length === 0 && !currentStageName) {
    return (
      <Box sx={{
        p: 2,
        display: 'flex', alignItems: 'center', gap: 1.5,
        border: `1px dashed ${COLORS.border}`,
        borderRadius: `${BORDER_RADIUS.sm}px`,
        backgroundColor: COLORS.background,
        width: '100%',
        ...sx,
      }}>
        <HistoryIcon sx={{ fontSize: 20, color: COLORS.textDisabled }} />
        <Box>
          <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textDisabled, display: 'block', mb: 0.25 }}>
            OPERATION HISTORY
          </Typography>
          <Typography variant="body2" sx={{ color: COLORS.textDisabled, fontSize: '0.8125rem' }}>
            No operation history available.
          </Typography>
        </Box>
      </Box>
    );
  }

  const itemsToShow = isExpanded ? timeline : timeline.slice(-1);
  const isCollapsed = !isExpanded && timeline.length > 1;

  return (
    <Box sx={sx}>
      <Box
        onClick={() => {
          if (timeline.length > 1 && controlledExpanded === undefined) {
            setInternalExpanded(p => !p);
          }
        }}
        sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          cursor: timeline.length > 1 ? 'pointer' : 'default',
          mb: 1.5,
          userSelect: 'none',
          py: 1,
          px: 0.5,
          borderRadius: `${BORDER_RADIUS.sm}px`,
          minHeight: 48,
          '&:hover': timeline.length > 1 ? { bgcolor: COLORS.hover } : {},
          transition: 'background-color 150ms ease',
        }}
      >
        <Typography sx={{ ...TYPOGRAPHY.overline, color: COLORS.textSecondary, letterSpacing: '0.06em' }}>
          OPERATION HISTORY
        </Typography>
        {timeline.length > 1 && controlledExpanded === undefined && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography sx={{ ...TYPOGRAPHY.caption, color: isExpanded ? COLORS.textSecondary : COLORS.primary, fontWeight: 500 }}>
              {isExpanded ? 'Collapse' : `Show ${timeline.length - 1} more`}
            </Typography>
            {isExpanded ? (
              <ExpandLessIcon sx={{ fontSize: 18, color: COLORS.textSecondary }} />
            ) : (
              <ExpandMoreIcon sx={{ fontSize: 18, color: COLORS.primary }} />
            )}
          </Box>
        )}
      </Box>
      <Box sx={{ pl: 0.5 }}>
        {itemsToShow.map((t, i) => (
          <TimelineCard
            key={t.type}
            icon={t.Icon}
            color={t.color}
            type={t.type}
            operator={t.operator}
            date={t.date}
            fields={t.fields}
            last={i === itemsToShow.length - 1}
            state="completed"
          />
        ))}
      </Box>
    </Box>
  );
}
