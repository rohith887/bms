import { Grid, Typography, Paper, Skeleton, Box } from "@mui/material";
import { KPI_DEFS } from '../../../utils/shared/dashboardHelpers';
import { COLORS } from '../../../theme/tokens';

export default function KpiStrip({ kpis, loading, activeFilter, onFilter }) {
  return (
    <Grid container spacing={1.25}>
      {KPI_DEFS.map((def) => {
        const IconCmp = def.icon;
        const value   = kpis[def.key] ?? 0;
        const isActive = activeFilter === def.filterStatus;

        return (
          <Grid item xs={6} sm={4} md={2} key={def.key}>
            {loading ? (
              <Paper elevation={0} sx={{ border: `1px solid ${COLORS.border}`, borderRadius: '10px', p: '10px 14px' }}>
                <Skeleton width="55%" height={14} />
                <Skeleton width="35%" height={32} sx={{ mt: 0.5 }} />
                <Skeleton width="60%" height={11} sx={{ mt: 0.25 }} />
              </Paper>
            ) : (
              <Paper
                elevation={0}
                onClick={() => onFilter(isActive ? null : def.filterStatus)}
                sx={{
                  border: `1.5px solid`,
                  borderColor: isActive ? def.color : COLORS.border,
                  borderTop: `3px solid ${def.color}`,
                  borderRadius: '10px',
                  p: '10px 14px',
                  cursor: 'pointer',
                  bgcolor: isActive ? `${def.color}07` : '#fff',
                  transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
                  boxShadow: isActive ? `0 0 0 2px ${def.color}22` : 'none',
                  '&:hover': {
                    borderColor: def.color,
                    bgcolor: `${def.color}05`,
                    boxShadow: `0 2px 8px ${def.color}18`,
                  },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                  <IconCmp sx={{ fontSize: 13, color: def.color }} />
                  <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: '0.05em', lineHeight: 1 }}>
                    {def.label}
                  </Typography>
                </Box>
                <Typography sx={{
                  fontSize: '1.75rem', fontWeight: 700, lineHeight: 1,
                  color: value > 0 ? def.color : COLORS.textPrimary,
                  fontFeatureSettings: '"tnum"', letterSpacing: '-0.01em',
                }}>
                  {value}
                </Typography>
                <Typography sx={{ fontSize: '0.62rem', color: COLORS.textDisabled, mt: 0.4, lineHeight: 1 }}>
                  {def.sublabel}
                </Typography>
              </Paper>
            )}
          </Grid>
        );
      })}
    </Grid>
  );
}
