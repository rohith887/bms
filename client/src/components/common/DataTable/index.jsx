import { useState, useCallback } from 'react';
import {
  Box, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TablePagination, TableSortLabel, Tooltip,
  TextField, InputAdornment, IconButton, Typography, Skeleton,
  Stack, Checkbox,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import RefreshIcon from '@mui/icons-material/Refresh';
import InboxIcon from '@mui/icons-material/Inbox';
import { COLORS, SHADOWS, BORDER_RADIUS, TRANSITIONS } from '../../../theme/tokens';

export default function DataTable({
  columns = [],
  rows = [],
  keyField = 'id',
  loading = false,
  totalCount,
  page: controlledPage,
  pageSize: controlledPageSize,
  onPageChange,
  onPageSizeChange,
  sortBy,
  sortOrder = 'asc',
  onSort,
  search: controlledSearch,
  onSearchChange,
  onRefresh,
  emptyMessage = 'No records found',
  emptyIcon,
  onRowClick,
  stickyFirstColumn = false,
  size = 'small',
  sx,
  toolbar,
  title,
  rowsPerPageOptions = [10, 25, 50, 100],
  dense = false,
  selectable = false,
  selectedIds,
  onSelectionChange,
  hideToolbar = false,
}) {
  // Internal state for client-side mode
  const [internalPage, setInternalPage] = useState(0);
  const [internalPageSize, setInternalPageSize] = useState(25);
  const [internalSearch, setInternalSearch] = useState('');
  const [internalSortBy, setInternalSortBy] = useState(null);
  const [internalSortOrder, setInternalSortOrder] = useState('asc');
  const [internalSelected, setInternalSelected] = useState(new Set());

  const isServerSide = totalCount !== undefined && onPageChange !== undefined;

  const page = isServerSide ? (controlledPage ?? 0) : internalPage;
  const pageSize = isServerSide ? (controlledPageSize ?? 25) : internalPageSize;
  const searchValue = controlledSearch !== undefined ? controlledSearch : internalSearch;
  const activeSortBy = sortBy !== undefined ? sortBy : internalSortBy;
  const activeSortOrder = sortOrder !== undefined ? sortOrder : internalSortOrder;

  const selectedSet = selectedIds !== undefined ? selectedIds : internalSelected;

  // Client-side filtering
  const filteredRows = (!isServerSide && internalSearch.trim())
    ? rows.filter(row =>
        columns.some(col => {
          if (col.key === 'actions') return false;
          const val = row[col.key];
          return val != null && String(val).toLowerCase().includes(internalSearch.toLowerCase());
        })
      )
    : rows;

  // Client-side sorting
  const sortedRows = (!isServerSide && internalSortBy)
    ? [...filteredRows].sort((a, b) => {
        const aVal = a[internalSortBy];
        const bVal = b[internalSortBy];
        if (aVal == null && bVal == null) return 0;
        if (aVal == null) return 1;
        if (bVal == null) return -1;
        const cmp = typeof aVal === 'string'
          ? aVal.localeCompare(bVal, undefined, { sensitivity: 'base' })
          : aVal - bVal;
        return internalSortOrder === 'desc' ? -cmp : cmp;
      })
    : filteredRows;

  const effectiveTotal = isServerSide ? totalCount : sortedRows.length;
  const displayRows = isServerSide
    ? rows
    : sortedRows.slice(page * pageSize, (page + 1) * pageSize);

  const getRowId = useCallback((row, idx) => {
    return typeof keyField === 'function' ? keyField(row, idx) : row[keyField] ?? idx;
  }, [keyField]);

  const handlePageChange = useCallback((e, newPage) => {
    if (isServerSide) { onPageChange(e, newPage); }
    else { setInternalPage(newPage); }
  }, [isServerSide, onPageChange]);

  const handlePageSizeChange = useCallback((e) => {
    if (isServerSide) { onPageSizeChange(e); }
    else { setInternalPageSize(Number(e.target.value)); setInternalPage(0); }
  }, [isServerSide, onPageSizeChange]);

  const handleSort = useCallback((colKey) => {
    if (onSort) { onSort(colKey); }
    else {
      setInternalSortOrder(prev => internalSortBy === colKey && prev === 'asc' ? 'desc' : 'asc');
      setInternalSortBy(colKey);
    }
  }, [onSort, internalSortBy]);

  const handleSearch = useCallback((value) => {
    if (onSearchChange) { onSearchChange(value); }
    else { setInternalSearch(value); setInternalPage(0); }
  }, [onSearchChange]);

  const handleSelectAll = useCallback((checked) => {
    const ids = checked ? new Set(displayRows.map((r, i) => getRowId(r, i))) : new Set();
    if (onSelectionChange) onSelectionChange(ids);
    else setInternalSelected(ids);
  }, [displayRows, getRowId, onSelectionChange]);

  const handleSelectRow = useCallback((id) => {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  }, [selectedSet, onSelectionChange]);

  const allSelected = displayRows.length > 0 && displayRows.every((r, i) => selectedSet.has(getRowId(r, i)));
  const someSelected = displayRows.some((r, i) => selectedSet.has(getRowId(r, i)));

  const cellPy = dense ? 0.25 : size === 'small' ? 0.5 : 0.75;

  // ─── Loading Skeleton ──────────────────────────────────────────────────
  if (loading) {
    return (
      <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden', borderColor: COLORS.border, ...sx }}>
        <Box sx={{ px: 1.5, py: 1, display: 'flex', alignItems: 'center', gap: 1, borderBottom: `1px solid ${COLORS.border}` }}>
          <Skeleton variant="rounded" width={200} height={32} sx={{ borderRadius: 1 }} />
          <Box sx={{ flex: 1 }} />
          <Skeleton variant="circular" width={28} height={28} />
        </Box>
        <Box sx={{ px: 1.5, py: 1 }}>
          <Stack spacing={0.75}>
            {Array.from({ length: 8 }).map((_, i) => (
              <Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                {selectable && <Skeleton variant="circular" width={16} height={16} />}
                {columns.slice(0, 6).map((col, ci) => (
                  <Skeleton key={ci} variant="rounded" width={col.minWidth || 100} height={16} sx={{ flexShrink: 0, borderRadius: 0.5 }} />
                ))}
              </Box>
            ))}
          </Stack>
        </Box>
      </Paper>
    );
  }

  const showToolbar = !hideToolbar && (searchValue !== undefined || onSearchChange !== undefined || !isServerSide || onRefresh || toolbar || title);

  return (
    <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden', borderColor: COLORS.border, ...sx }}>
      {/* ── Toolbar ─────────────────────────────────────────────────────── */}
      {showToolbar && (
        <Box sx={{
          px: 1.5, py: 0.75,
          display: 'flex', alignItems: 'center', gap: 1,
          borderBottom: `1px solid ${COLORS.border}`,
          flexWrap: 'wrap',
          bgcolor: COLORS.surface,
        }}>
          {title && (
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: COLORS.textPrimary, mr: 0.5, letterSpacing: '-0.005em' }}>
              {title}
            </Typography>
          )}

          {/* Search */}
          <TextField
            size="small"
            placeholder={searchValue === undefined && !onSearchChange ? undefined : "Search..."}
            value={searchValue !== undefined ? searchValue : ''}
            onChange={(e) => handleSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 15, color: COLORS.textDisabled }} />
                </InputAdornment>
              ),
              endAdornment: searchValue ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => handleSearch('')} sx={{ p: 0.25 }}>
                    <ClearIcon sx={{ fontSize: 14 }} />
                  </IconButton>
                </InputAdornment>
              ) : null,
            }}
            sx={{
              width: { xs: '100%', sm: 200 },
              '& .MuiInputBase-root': { fontSize: '0.75rem', height: 30 },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.border },
              '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.textSecondary },
            }}
            inputProps={{ 'aria-label': 'Search table' }}
          />

          {/* Selection count */}
          {selectable && selectedSet.size > 0 && (
            <Typography sx={{ fontSize: '0.7rem', color: COLORS.primary, fontWeight: 500, ml: 0.5 }}>
              {selectedSet.size} selected
            </Typography>
          )}

          <Box sx={{ flex: 1 }} />

          {toolbar}

          {onRefresh && (
            <Tooltip title="Refresh">
              <IconButton size="small" onClick={onRefresh} sx={{ p: 0.5 }} aria-label="Refresh data">
                <RefreshIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}

          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', color: COLORS.textSecondary }}>
            {effectiveTotal} record{effectiveTotal !== 1 ? 's' : ''}
          </Typography>
        </Box>
      )}

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <TableContainer sx={{ overflow: 'auto', flex: 1, minHeight: 0 }}>
        <Table size={size} stickyHeader sx={{ minWidth: columns.reduce((sum, c) => sum + (c.minWidth || 80), 0) + (selectable ? 48 : 0) }}>
          <TableHead>
            <TableRow>
              {selectable && (
                <TableCell padding="checkbox" sx={{ bgcolor: '#F5F7FA', width: 48, py: cellPy }}>
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={!allSelected && someSelected}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    sx={{ '&.Mui-checked': { color: COLORS.primary }, '&.MuiCheckbox-indeterminate': { color: COLORS.primary } }}
                  />
                </TableCell>
              )}
              {columns.map((col, colIndex) => {
                const isFirst = stickyFirstColumn && colIndex === 0;
                return (
                  <TableCell
                    key={col.key}
                    align={col.align || 'left'}
                    sx={{
                      minWidth: col.minWidth,
                      fontWeight: 600,
                      fontSize: '0.7rem',
                      color: COLORS.textSecondary,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap',
                      bgcolor: '#F5F7FA',
                      py: cellPy,
                      borderBottom: `1px solid ${COLORS.border}`,
                      userSelect: 'none',
                      ...(isFirst ? { position: 'sticky', left: selectable ? 48 : 0, zIndex: 3 } : {}),
                      ...(col.sx || {}),
                    }}
                  >
                    {col.sortable ? (
                      <TableSortLabel
                        active={activeSortBy === (col.sortKey || col.key)}
                        direction={activeSortBy === (col.sortKey || col.key) ? activeSortOrder : 'asc'}
                        onClick={() => handleSort(col.sortKey || col.key)}
                        sx={{ '&.Mui-active': { color: COLORS.textPrimary } }}
                      >
                        {col.label}
                      </TableSortLabel>
                    ) : col.label}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {displayRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + (selectable ? 1 : 0)} align="center" sx={{ py: 8, borderBottom: 'none' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ color: COLORS.textDisabled, mb: 0.5 }}>
                      {emptyIcon || <InboxIcon sx={{ fontSize: 40, opacity: 0.5 }} />}
                    </Box>
                    <Typography sx={{ fontSize: '0.8125rem', fontWeight: 500, color: COLORS.textSecondary }}>
                      {emptyMessage}
                    </Typography>
                    {!isServerSide && internalSearch && (
                      <Typography sx={{ fontSize: '0.72rem', color: COLORS.textDisabled, mt: 0.25 }}>
                        Try adjusting your search or filters
                      </Typography>
                    )}
                  </Box>
                </TableCell>
              </TableRow>
            ) : displayRows.map((row, idx) => {
              const rowId = getRowId(row, idx);
              const isSelected = selectedSet.has(rowId);
              return (
                <TableRow
                  key={rowId}
                  hover
                  selected={isSelected}
                  onClick={() => onRowClick && onRowClick(row)}
                  sx={{
                    cursor: onRowClick ? 'pointer' : 'default',
                    '&:last-child td': { borderBottom: 0 },
                    transition: TRANSITIONS.fast,
                  }}
                >
                  {selectable && (
                    <TableCell padding="checkbox" sx={{ py: cellPy, width: 48 }}>
                      <Checkbox
                        size="small"
                        checked={isSelected}
                        onChange={() => handleSelectRow(rowId)}
                        onClick={(e) => e.stopPropagation()}
                        sx={{ '&.Mui-checked': { color: COLORS.primary } }}
                      />
                    </TableCell>
                  )}
                  {columns.map((col, colIndex) => {
                    const isFirst = stickyFirstColumn && colIndex === 0;
                    const rawValue = row[col.key];
                    const cellContent = col.render ? col.render(row) : (rawValue != null ? String(rawValue) : '\u2014');
                    return (
                      <TableCell
                        key={col.key}
                        align={col.align || 'left'}
                        sx={{
                          py: cellPy,
                          px: 1,
                          fontSize: '0.8125rem',
                          lineHeight: 1.4,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: col.maxWidth || (col.minWidth ? col.minWidth + 60 : undefined),
                          ...(isFirst ? { position: 'sticky', left: selectable ? 48 : 0, zIndex: 1, bgcolor: COLORS.surface } : {}),
                          ...(col.cellSx || {}),
                        }}
                      >
                        {col.render ? (
                          <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cellContent}</Box>
                        ) : (
                          <Tooltip title={rawValue != null && String(rawValue).length > 30 ? String(rawValue) : ''} enterDelay={600}>
                            <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{cellContent}</Box>
                          </Tooltip>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ── Pagination ──────────────────────────────────────────────────── */}
      {effectiveTotal > 0 && (
        <TablePagination
          component="div"
          count={effectiveTotal}
          page={page}
          onPageChange={handlePageChange}
          rowsPerPage={pageSize}
          onRowsPerPageChange={handlePageSizeChange}
          rowsPerPageOptions={rowsPerPageOptions}
        />
      )}
    </Paper>
  );
}
