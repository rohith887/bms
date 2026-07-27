import { Box, Typography } from '@mui/material';
import Panel from './Panel';
import SkeletonRows from './SkeletonRows';
import { COLORS } from '../../../theme/tokens';

export default function WorkflowDistribution({ kpis, loading }) {
  const stages = [
    { label: 'Awaiting Loading',    value: kpis.awaiting_loading     || 0, color: '#16A34A' },
    { label: 'Loading',             value: kpis.loading_in_progress  || 0, color: '#3B82F6' },
    { label: 'Awaiting Unloading',  value: kpis.awaiting_unloading   || 0, color: '#D97706' },
    { label: 'Unloading',           value: kpis.unloading_in_progress|| 0, color: '#F59E0B' },
    { label: 'Awaiting Cleaning',   value: kpis.awaiting_cleaning    || 0, color: '#0891B2' },
    { label: 'Cleaning',            value: kpis.cleaning_in_progress || 0, color: '#14B8A6' },
    { label: 'Awaiting QA',         value: kpis.awaiting_qa          || 0, color: '#7C3AED' },
    { label: 'QA',                  value: kpis.qa_in_progress       || 0, color: '#8B5CF6' },
    { label: 'QA Failed',           value: kpis.qa_failed            || 0, color: '#EF4444' },
  ];
  const maxVal = Math.max(...stages.map((s) => s.value), 1);

  return (
    <Panel title="Workflow Distribution">
      {loading ? <SkeletonRows n={9} h={22} /> : (
        <Box sx={{ px: 2, py: 1.5 }}>
          {stages.map((s) => (
            <Box key={s.label} sx={{ mb: 0.85 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.2 }}>
                <Typography sx={{ fontSize: '0.68rem', color: COLORS.textSecondary }}>{s.label}</Typography>
                <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: s.value > 0 ? s.color : COLORS.textDisabled, fontFeatureSettings: '"tnum"', minWidth: 18, textAlign: 'right' }}>{s.value}</Typography>
              </Box>
              <Box sx={{ height: 6, borderRadius: 3, bgcolor: '#F0F2F5', overflow: 'hidden' }}>
                <Box sx={{ height: '100%', width: `${(s.value / maxVal) * 100}%`, bgcolor: s.color, borderRadius: 3, minWidth: s.value > 0 ? 3 : 0, transition: 'width 0.5s ease' }} />
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}
