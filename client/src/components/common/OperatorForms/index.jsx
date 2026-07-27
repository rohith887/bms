/**
 * OperatorForms
 *
 * Shared form body components for the four operator workflow pages.
 * Used by both:
 *  - Operator Portal: pages/loader/ScanLoad, pages/unloader/ScanUnload,
 *                     pages/cleaner/ScanClean, pages/qa/ScanInspect
 *  - Manager Mobile Companion: mobile/pages/MobileWorkflowPage
 *
 * Each component renders only the form fields — no layout, no shell,
 * no navigation. They are always wrapped in <FormCard> by the caller.
 *
 * Props pattern: { form, setForm, bays, tanks, materials }
 * All lists are plain arrays; each component uses only what it needs.
 */

import { Box, TextField, MenuItem, Radio, RadioGroup, FormControlLabel, FormControl, FormLabel } from '@mui/material';

// ─── Inspection type catalogue (single source of truth) ──────────────────────
export const INSPECTION_TYPES = [
  'Cleaning Quality',
  'Physical Condition',
  'Structural Damage',
  'Label Condition',
  'QR Code Condition',
  'Container Integrity',
  'Lid Condition',
  'Seal Condition',
  'Wheel Condition',
  'Contamination',
  'Odour',
  'Moisture',
  'Cracks',
  'Broken Handle',
  'Broken Lock',
  'Bent Frame',
  'Foreign Material',
  'General Appearance',
];

// ─── Loader form ─────────────────────────────────────────────────────────────
export function LoaderForm({ form, setForm, bays, tanks, materials }) {
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField label="Bay" select value={form.bayId} onChange={uf('bayId')} required>
        {bays.map((b) => (
          <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Name}</MenuItem>
        ))}
      </TextField>

      <TextField label="Tank" select value={form.tankId} onChange={uf('tankId')} required disabled={!form.bayId}>
        {tanks.map((t) => (
          <MenuItem key={t.Tank_ID} value={t.Tank_ID}>{t.Tank_Name}</MenuItem>
        ))}
      </TextField>

      <TextField label="Material" select value={form.materialId} onChange={uf('materialId')} required>
        {materials.map((m) => (
          <MenuItem key={m.Material_ID} value={m.Material_ID}>{m.Material_Name}</MenuItem>
        ))}
      </TextField>

      <TextField
        label="Comments"
        value={form.comments}
        onChange={uf('comments')}
        multiline
        rows={2}
        inputProps={{ maxLength: 500 }}
      />
    </Box>
  );
}

// ─── Unloader form ────────────────────────────────────────────────────────────
export function UnloaderForm({ form, setForm, bays, tanks }) {
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField label="Bay" select value={form.bayId} onChange={uf('bayId')}>
        <MenuItem value=""><em>None</em></MenuItem>
        {bays.map((b) => (
          <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Name}</MenuItem>
        ))}
      </TextField>

      <TextField label="Tank" select value={form.tankId} onChange={uf('tankId')} disabled={!form.bayId}>
        <MenuItem value=""><em>None</em></MenuItem>
        {tanks.map((t) => (
          <MenuItem key={t.Tank_ID} value={t.Tank_ID}>{t.Tank_Name}</MenuItem>
        ))}
      </TextField>

      <TextField
        label="Unloading Condition"
        select
        value={form.unloadingCondition}
        onChange={uf('unloadingCondition')}
        required
      >
        <MenuItem value="Normal">Normal</MenuItem>
        <MenuItem value="Damaged">Damaged</MenuItem>
        <MenuItem value="Contamination_Suspected">Contamination Suspected</MenuItem>
      </TextField>

      <TextField
        label="Comments"
        value={form.comments}
        onChange={uf('comments')}
        multiline
        rows={2}
        inputProps={{ maxLength: 500 }}
      />
    </Box>
  );
}

// ─── Cleaner form ─────────────────────────────────────────────────────────────
export function CleanerForm({ form, setForm, bays, tanks }) {
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField label="Bay" select value={form.bayId} onChange={uf('bayId')}>
        <MenuItem value=""><em>None</em></MenuItem>
        {bays.map((b) => (
          <MenuItem key={b.Bay_ID} value={b.Bay_ID}>{b.Bay_Name}</MenuItem>
        ))}
      </TextField>

      <TextField label="Tank" select value={form.tankId} onChange={uf('tankId')} disabled={!form.bayId}>
        <MenuItem value=""><em>None</em></MenuItem>
        {tanks.map((t) => (
          <MenuItem key={t.Tank_ID} value={t.Tank_ID}>{t.Tank_Name}</MenuItem>
        ))}
      </TextField>

      <TextField
        label="Comments"
        value={form.comments}
        onChange={uf('comments')}
        multiline
        rows={2}
        inputProps={{ maxLength: 500 }}
      />
    </Box>
  );
}

// ─── QA Inspector form ────────────────────────────────────────────────────────
export function QAForm({ form, setForm }) {
  const uf = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        select
        label="Inspection Type"
        value={form.inspectionType}
        onChange={uf('inspectionType')}
        required
      >
        <MenuItem value=""><em>Select inspection type</em></MenuItem>
        {INSPECTION_TYPES.map((t) => (
          <MenuItem key={t} value={t}>{t}</MenuItem>
        ))}
      </TextField>

      <TextField
        label="Remarks"
        value={form.remarks}
        onChange={uf('remarks')}
        multiline
        rows={3}
        placeholder="Describe your observation…"
        inputProps={{ maxLength: 1000 }}
      />

      <FormControl component="fieldset">
        <FormLabel component="legend" sx={{ fontWeight: 600, fontSize: '0.875rem', mb: 0.5 }}>
          Overall Result
        </FormLabel>
        <RadioGroup row value={form.overallResult} onChange={uf('overallResult')}>
          <FormControlLabel value="PASS" control={<Radio color="success" />} label="PASS" />
          <FormControlLabel value="FAIL" control={<Radio color="error"   />} label="FAIL" />
        </RadioGroup>
      </FormControl>
    </Box>
  );
}
