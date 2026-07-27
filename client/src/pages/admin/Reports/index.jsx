import { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, TextField, Button, Typography, Chip,
  Paper, Grid, Tooltip, IconButton, Collapse, InputAdornment,
} from '@mui/material';
import {
  Search, Clear, Autorenew, MoveDown,
  CleaningServices, FactCheckOutlined, Schedule,
  Person, Timer, FileDownload, PictureAsPdf,
  Description as CsvIcon, Today as TodayIcon,
  Warning as WarningIcon, CheckCircle as CheckCircleIcon,
  Assessment,
  FilterList as FilterListIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import PageHeader from '../../../components/common/PageHeader';
import DataTable from '../../../components/common/DataTable';
import useAuth from '../../../hooks/useAuth';
import reportService from '../../../services/reportService';

const C={primary:'#0F4C81',success:'#2E7D32',warning:'#EF6C00',error:'#C62828',info:'#1565C0',purple:'#7B1FA2',teal:'#00838F',grey:'#607080'};

function fmtDateTime(ts){if(!ts)return'\u2014';const d=new Date(ts);return`${d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})} ${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}`;}
function durMin(a,b){if(!a||!b)return'\u2014';const m=Math.round((new Date(b)-new Date(a))/60000);const h=Math.floor(m/60),r=m%60;return h>0?`${h}h ${r}m`:`${r}m`;}

function durRaw(start, end) {
  if (!start || !end) return null;

  return Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / 60000
  );
}
const REPORT_CONFIG={
  loading:{
    label:'Loading Report',icon:Autorenew,color:C.info,heading:'Loading Performance Analytics',
    columns:[
      {key:'Bin_Number',label:'Bin',w:90},{key:'Loader_Name',label:'Loader',w:110},{key:'Material_Name',label:'Material',w:120},{key:'Batch_Number',label:'Batch',w:100},{key:'Quantity_Loaded',label:'Qty',w:70},{key:'Bay_Name',label:'Bay',w:80},{key:'Tank_Name',label:'Tank',w:80},{key:'Loading_Start_At',label:'Started',w:150,ts:1},{key:'Loading_Completed_At',label:'Completed',w:150,ts:1},
      {key:'_duration',label:'Duration',w:80,render:(r)=>durMin(r.Loading_Start_At,r.Loading_Completed_At)},
    ],
  },
  unloading:{
    label:'Unloading Report',icon:MoveDown,color:C.warning,heading:'Unloading Efficiency Analytics',
    columns:[
      {key:'Bin_Number',label:'Bin',w:90},{key:'Unloader_Name',label:'Unloader',w:110},{key:'Material_Name',label:'Material',w:110},{key:'Batch_Number',label:'Batch',w:90},{key:'Quantity_Unloaded',label:'Qty',w:70},{key:'Unloading_Condition',label:'Condition',w:100},{key:'Unloading_Start_At',label:'Started',w:150,ts:1},{key:'Unloading_Completed_At',label:'Completed',w:150,ts:1},
      {key:'_duration',label:'Duration',w:80,render:(r)=>durMin(r.Unloading_Start_At,r.Unloading_Completed_At)},
    ],
  },
  cleaning:{
    label:'Cleaning Report',icon:CleaningServices,color:C.teal,heading:'Cleaning Operations Analytics',
    columns:[
      {key:'Bin_Number',label:'Bin',w:90},{key:'Cleaner_Name',label:'Cleaner',w:110},{key:'Cleaning_Method',label:'Method',w:100},{key:'Cleaning_Agent',label:'Agent',w:100},{key:'Water_Temp_Celsius',label:'Temp',w:70},{key:'Rinse_Cycles',label:'Rinses',w:70},{key:'Cleaning_Start_At',label:'Started',w:150,ts:1},{key:'Cleaning_Completed_At',label:'Completed',w:150,ts:1},
      {key:'_duration',label:'Duration',w:80,render:(r)=>durMin(r.Cleaning_Start_At,r.Cleaning_Completed_At)},
    ],
  },
  qa:{
    label:'QA Report',icon:FactCheckOutlined,color:C.purple,heading:'Quality Assurance Analytics',
    columns:[
      {key:'Bin_Number',label:'Bin',w:90},{key:'QA_Inspector_Name',label:'Inspector',w:120},{key:'Overall_Result',label:'Result',w:70,render:(r)=>(<Chip label={r.Overall_Result||'-'} size="small" color={r.Overall_Result==='PASS'?'success':'error'} variant="outlined" sx={{height:18,fontSize:'0.75rem',fontWeight:600}}/>)},{key:'QA_Start_At',label:'Started',w:150,ts:1},{key:'QA_Completed_At',label:'Completed',w:150,ts:1},
      {key:'_duration',label:'Duration',w:80,render:(r)=>durMin(r.QA_Start_At,r.QA_Completed_At)},
    ],
  },
  'bin-lifecycle':{
    label:'Cycle History',icon:Schedule,color:C.primary,heading:'Complete Lifecycle Analytics',
    columns:[
      {key:'Bin_Number',label:'Bin',w:90},{key:'Cycle_ID',label:'Cycle',w:60},{key:'Loading_Duration_Minutes',label:'Loading',w:85,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{r.Loading_Duration_Minutes!=null?`${r.Loading_Duration_Minutes}m`:'\u2014'}</Typography>},{key:'Unloading_Duration_Minutes',label:'Unload',w:80,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{r.Unloading_Duration_Minutes!=null?`${r.Unloading_Duration_Minutes}m`:'\u2014'}</Typography>},{key:'Cleaning_Duration_Minutes',label:'Clean',w:80,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{r.Cleaning_Duration_Minutes!=null?`${r.Cleaning_Duration_Minutes}m`:'\u2014'}</Typography>},{key:'QA_Duration_Minutes',label:'QA',w:75,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{r.QA_Duration_Minutes!=null?`${r.QA_Duration_Minutes}m`:'\u2014'}</Typography>},{key:'Total_Cycle_Duration_Minutes',label:'Total',w:85,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem',fontWeight:600}}>{r.Total_Cycle_Duration_Minutes!=null?`${r.Total_Cycle_Duration_Minutes}m`:'\u2014'}</Typography>},{key:'Cycle_End_At',label:'Completed',w:150,ts:1},
    ],
  },
  'user-activity':{
    label:'Operator Performance',icon:Person,color:C.teal,heading:'Operator Productivity Analytics',
    columns:[
      {key:'Full_Name',label:'User',w:130},{key:'Role',label:'Role',w:100},{key:'Loading_Count',label:'Loading',w:70},{key:'Unloading_Count',label:'Unload',w:70},{key:'Cleaning_Count',label:'Clean',w:70},{key:'QA_Count',label:'QA',w:60},{key:'Last_Activity',label:'Last Active',w:150,ts:1},
    ],
  },
  'audit-trail':{
    label:'Audit Trail',icon:Assessment,color:C.grey,heading:'Business Activity Analytics',
    columns:[
      {key:'Event_Timestamp',label:'Time',w:160,ts:1},{key:'Action_Type',label:'Action',w:130,render:(r)=><Typography variant="caption" sx={{fontSize:'0.8125rem',fontWeight:500}}>{(r.Action_Type||'').replace(/_/g,' ')}</Typography>},{key:'Actor_Name',label:'Actor',w:120},{key:'Target_Entity',label:'Entity',w:100},{key:'Target_ID',label:'ID',w:70},
    ],
  },
};

export default function Reports(){
  const {user,logout}=useAuth();const nav=useNavigate();
  const [rt,setRt]=useState('loading');
  const [f,setF]=useState({fromDate:'',toDate:'',binNumber:'',materialId:'',bayId:'',tankId:''});
  const [data,setData]=useState({rows:[],totalCount:0});
  const [loading,setLoading]=useState(false);const [err,setErr]=useState('');
  const [page,setPage]=useState(0);const [ps,setPs]=useState(50);
  const [search,setSearch]=useState('');
  const [showFilters,setShowFilters]=useState(false);

  const cfg=REPORT_CONFIG[rt]||REPORT_CONFIG.loading;
  const REPORT_TYPES=Object.entries(REPORT_CONFIG).map(([k,v])=>({value:k,label:v.label,icon:v.icon,color:v.color}));

  const FILTER_LABELS={binNumber:'Bin #',materialId:'Material',bayId:'Bay',tankId:'Tank',fromDate:'From',toDate:'To'};
  const activeFilterChips=useMemo(()=>{
    const chips=[];
    Object.entries(f).forEach(([key,val])=>{
      if(val)chips.push({key,label:`${FILTER_LABELS[key]||key}: ${val}`});
    });
    return chips;
  },[f]);
  const hasActiveFilters=activeFilterChips.length>0;
  const clearAllFilters=()=>setF({fromDate:'',toDate:'',binNumber:'',materialId:'',bayId:'',tankId:''});
  const removeFilter=(key)=>setF(prev=>({...prev,[key]:''}));

  const fetchReport=useCallback(async()=>{
    setErr('');setLoading(true);
    try{
      const res=await reportService.generateReport({
        reportType:rt,fromDate:f.fromDate||null,toDate:f.toDate||null,
        binNumber:f.binNumber||null,materialId:f.materialId||null,
        bayId:f.bayId||null,tankId:f.tankId||null,
        page:page+1,pageSize:ps,
      });
      const r=res.data?.data||{};setData({rows:r.rows||[],totalCount:r.totalCount||0});
    }catch(e){setErr(e.response?.data?.error?.message||'Failed');setData({rows:[],totalCount:0});}
    finally{setLoading(false);}
  },[rt,f,page,ps]);

  useEffect(()=>{fetchReport();},[fetchReport]);

  const filteredRows=useMemo(()=>{
    if(!search.trim())return data.rows;
    const q=search.toLowerCase();
    return data.rows.filter(r=>cfg.columns.some(c=>{
      if(c.key==='_duration')return false;
      const v=r[c.key];return v!=null&&String(v).toLowerCase().includes(q);
    }));
  },[data.rows,search,cfg]);

  const totalCount=filteredRows.length;

  // Stats derived from FULL report data (NOT search-filtered)
  const stats=useMemo(()=>{
    const rows=data.rows||[];
    if(!rows.length)return null;
    let highlight='',completed=0,pending=0,avgDuration=null,generatedAt=null;
    if(rt==='qa'){
      const pass=rows.filter(r=>r.Overall_Result==='PASS').length;
      highlight=`${Math.round(pass/rows.length*100)}% pass rate`;
      completed=pass;pending=rows.length-pass;
    }else if(rt==='loading'||rt==='unloading'||rt==='cleaning'){
      const startKey=rt==='loading'?'Loading_Start_At':rt==='unloading'?'Unloading_Start_At':'Cleaning_Start_At';
      const endKey=rt==='loading'?'Loading_Completed_At':rt==='unloading'?'Unloading_Completed_At':'Cleaning_Completed_At';
      completed=rows.filter(r=>r[endKey]).length;
      pending=rows.length-completed;
      avgDuration=completed?Math.round(rows.reduce((s,r)=>s+(durRaw(r[startKey],r[endKey])||0),0)/rows.length):null;
    }else if(rt==='bin-lifecycle'){
      completed=rows.filter(r=>r.Cycle_End_At).length;
      pending=rows.length-completed;
      avgDuration=rows.length?Math.round(rows.reduce((s,r)=>s+(r.Total_Cycle_Duration_Minutes||0),0)/rows.length):null;
    }else{
      completed=rows.length;
      pending=0;
    }
    generatedAt=new Date().toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    return{total:rows.length,completed,pending,avgDuration,generatedAt,highlight};
  },[data.rows,rt]);

  const dataTableColumns = useMemo(() => cfg.columns.map(c => ({
    key: c.key,
    label: c.label,
    minWidth: c.w,
    render: c.render || (c.ts ? (row) => fmtDateTime(row[c.key]) : undefined),
  })), [cfg]);

  const handlePageChange = useCallback((_, newPage) => {
    setPage(newPage);
  }, []);

  const handlePageSizeChange = useCallback((e) => {
    setPs(Number(e.target.value));
    setPage(0);
  }, []);

  const handleExcel=()=>{const rows=filteredRows.map(r=>{const o={};cfg.columns.filter(c=>c.key!=='_duration').forEach(c=>{o[c.label]=r[c.key]!=null?String(r[c.key]):'';});return o;});const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Report');XLSX.writeFile(wb,`PBLMS_${rt}.xlsx`);};
  const handlePdf=()=>{const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});doc.setFontSize(7);doc.text(`PBLMS — ${cfg.label}`,14,10);const head=[cfg.columns.filter(c=>c.key!=='_duration').map(c=>c.label)];const body=filteredRows.map(r=>cfg.columns.filter(c=>c.key!=='_duration').map(c=>{const v=r[c.key];return v!=null&&typeof v!=='object'?String(v):'';}));doc.autoTable({head,body,startY:14,styles:{fontSize:5},headStyles:{fontSize:5,fillColor:[15,76,129]}});doc.save(`PBLMS_${rt}.pdf`);};
  const handleCsv=()=>{const headers=cfg.columns.filter(c=>c.key!=='_duration').map(c=>c.label).join(',');const body=filteredRows.map(r=>cfg.columns.filter(c=>c.key!=='_duration').map(c=>{const v=r[c.key];return v!=null?`"${String(v).replace(/"/g,'""')}"`:'';}).join(','));const csv=[headers,...body].join('\n');const blob=new Blob([csv],{type:'text/csv'});const url=window.URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`PBLMS_${rt}.csv`;document.body.appendChild(a);a.click();document.body.removeChild(a);window.URL.revokeObjectURL(url);};

  const paginatedRows = filteredRows.slice(page * ps, (page + 1) * ps);

  return(
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>

        {/* Page Header */}
        <PageHeader
          title="Reports & Analytics"
          subtitle={cfg.heading}
        />

        {/* Report Type Tabs */}
        <Box sx={{flexShrink:0,mb:0.75,display:'flex',gap:0,borderBottom:'1px solid','borderColor':'divider',overflow:'hidden'}}>
          {REPORT_TYPES.map(t=>{
            const active=rt===t.value;
            return(
              <Button
                key={t.value}
                startIcon={<t.icon sx={{fontSize:16,color:active?'#0F4C81':'#9CA3AF',transition:'color 0.15s'}}/>}
                onClick={()=>{setRt(t.value);setPage(0);setData({rows:[],totalCount:0});setSearch('');}}
                disableRipple
                sx={{
                  textTransform:'none',borderRadius:0,px:2.25,py:1,minHeight:38,minWidth:0,
                  fontSize:'0.8rem',fontWeight:active?600:500,
                  color:active?'#1F2937':'#6B7280',
                  borderBottom:'2px solid',borderColor:active?'#0F4C81':'transparent',
                  mb:'-1px',
                  transition:'all 0.15s ease',
                  '&:hover':{
                    backgroundColor:active?'transparent':'#F9FAFB',
                    color:active?'#1F2937':'#374151',
                    '& .MuiButton-startIcon>*':{color:active?'#0F4C81':'#6B7280'},
                  },
                  gap:0.75,
                  whiteSpace:'nowrap',
                }}
                aria-label={`Show ${t.label}`}
                aria-pressed={active}
              >
                {t.label}
              </Button>
            );
          })}
        </Box>

        {/* ─── Search + Filter toolbar ─────────────────────────────── */}
        <Box sx={{ flexShrink: 0, mb: 1 }}>
          {/* Row 1: Search + toggle + actions */}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: showFilters ? 1 : 0 }}>
            <TextField
              size="small"
              placeholder="Search records..."
              value={search}
              onChange={(e) => {setSearch(e.target.value);setPage(0);}}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search sx={{ fontSize: 15, color: '#9CA3AF' }} />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => {setSearch('');setPage(0);}} sx={{ p: 0.25 }}>
                      <Clear sx={{ fontSize: 14 }} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              }}
              sx={{ flex: 1, maxWidth: 380, '& .MuiInputBase-root': { fontSize: '0.75rem', height: 32 } }}
            />
            <Button
              size="small"
              variant={showFilters ? 'contained' : 'outlined'}
              startIcon={<FilterListIcon sx={{ fontSize: 15 }} />}
              onClick={() => setShowFilters(p => !p)}
              endIcon={showFilters ? <ExpandLessIcon sx={{ fontSize: 14 }} /> : <ExpandMoreIcon sx={{ fontSize: 14 }} />}
              sx={{ fontSize: '0.72rem', borderRadius: 1.5, whiteSpace: 'nowrap' }}
            >
              Filters {hasActiveFilters ? `(${activeFilterChips.length})` : ''}
            </Button>
            <Button
              variant="contained" size="small"
              startIcon={<Search sx={{fontSize:14}}/>}
              onClick={fetchReport} disabled={loading}
              sx={{fontSize:'0.72rem',borderRadius:1.5,whiteSpace:'nowrap'}}
              aria-label="Generate report"
            >
              Generate
            </Button>
            {hasActiveFilters && (
              <Button
                size="small"
                variant="text"
                startIcon={<Clear sx={{ fontSize: 14 }} />}
                onClick={() => {clearAllFilters();setSearch('');}}
                sx={{ fontSize: '0.7rem', color: 'text.secondary', borderRadius: 1.5, whiteSpace: 'nowrap' }}
              >
                Clear All
              </Button>
            )}
          </Box>

          {/* Row 2: Filter fields (collapsible) */}
          <Collapse in={showFilters}>
            <Paper
              elevation={0}
              sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'grey.200', bgcolor: '#FAFBFC' }}
            >
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    fullWidth size="small" placeholder="Bin #"
                    value={f.binNumber} onChange={e=>setF(p=>({...p,binNumber:e.target.value}))}
                    inputProps={{'aria-label':'Filter by bin number'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    fullWidth size="small" placeholder="Material ID" type="number"
                    value={f.materialId} onChange={e=>setF(p=>({...p,materialId:e.target.value}))}
                    inputProps={{min:0,'aria-label':'Filter by material'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    fullWidth size="small" placeholder="Bay" type="number"
                    value={f.bayId} onChange={e=>setF(p=>({...p,bayId:e.target.value}))}
                    inputProps={{min:0,'aria-label':'Filter by bay'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    fullWidth size="small" placeholder="Tank" type="number"
                    value={f.tankId} onChange={e=>setF(p=>({...p,tankId:e.target.value}))}
                    inputProps={{min:0,'aria-label':'Filter by tank'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    type="date" fullWidth size="small"
                    InputLabelProps={{shrink:true}}
                    value={f.fromDate} onChange={e=>setF(p=>({...p,fromDate:e.target.value}))}
                    inputProps={{'aria-label':'From date'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                    label="From"
                  />
                </Grid>
                <Grid item xs={12} sm={6} md={4} lg={2}>
                  <TextField
                    type="date" fullWidth size="small"
                    InputLabelProps={{shrink:true}}
                    value={f.toDate} onChange={e=>setF(p=>({...p,toDate:e.target.value}))}
                    inputProps={{'aria-label':'To date'}}
                    sx={{ '& .MuiInputBase-root': { fontSize: '0.78rem' } }}
                    label="To"
                  />
                </Grid>
              </Grid>
            </Paper>
          </Collapse>

          {/* Row 3: Active filter chips + record count */}
          {(hasActiveFilters || (!loading && data.rows.length > 0)) && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75, flexWrap: 'wrap' }}>
              {activeFilterChips.map(chip => (
                <Chip
                  key={chip.key}
                  label={chip.label}
                  size="small"
                  onDelete={() => removeFilter(chip.key)}
                  sx={{ height: 22, fontSize: '0.68rem', fontWeight: 500 }}
                />
              ))}
              {!loading && data.rows.length > 0 && (
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem', ml: 'auto' }}>
                  {data.totalCount} record{data.totalCount !== 1 ? 's' : ''}
                </Typography>
              )}
            </Box>
          )}
        </Box>

        {err&&<Typography sx={{mb:0.5,fontSize:'0.72rem',color:C.error,bgcolor:'#FFEBEE',px:1.5,py:0.5,borderRadius:1}}>{err}</Typography>}

        {/* Status chips */}
        {!loading && stats && (
          <Box sx={{flexShrink:0,display:'flex',alignItems:'center',gap:1,mb:0.75,flexWrap:'wrap'}}>
            <Box sx={{display:'flex',alignItems:'center',gap:0.5,px:1.25,py:0.5,borderRadius:'8px',border:'1px solid','borderColor':'divider',backgroundColor:'#F8FAFC'}}>
              <TodayIcon sx={{fontSize:13,color:'#0F4C81'}}/>
              <Box sx={{display:'flex',alignItems:'baseline',gap:0.35}}>
                <Typography sx={{fontSize:'0.85rem',fontWeight:700,color:'#1F2937',lineHeight:1.2}}>{stats.total}</Typography>
                <Typography sx={{fontSize:'0.68rem',fontWeight:500,color:'#6B7280',lineHeight:1.2}}>Records</Typography>
              </Box>
            </Box>
            <Box sx={{display:'flex',alignItems:'center',gap:0.5,px:1.25,py:0.5,borderRadius:'8px',border:'1px solid','borderColor':'divider',backgroundColor:'#F0FDF4'}}>
              <CheckCircleIcon sx={{fontSize:13,color:'#22C55E'}}/>
              <Box sx={{display:'flex',alignItems:'baseline',gap:0.35}}>
                <Typography sx={{fontSize:'0.85rem',fontWeight:700,color:'#1F2937',lineHeight:1.2}}>{stats.completed}</Typography>
                <Typography sx={{fontSize:'0.68rem',fontWeight:500,color:'#6B7280',lineHeight:1.2}}>Completed</Typography>
              </Box>
            </Box>
            <Box sx={{display:'flex',alignItems:'center',gap:0.5,px:1.25,py:0.5,borderRadius:'8px',border:'1px solid','borderColor':'divider',backgroundColor:'#FFFBEB'}}>
              <WarningIcon sx={{fontSize:13,color:'#F59E0B'}}/>
              <Box sx={{display:'flex',alignItems:'baseline',gap:0.35}}>
                <Typography sx={{fontSize:'0.85rem',fontWeight:700,color:'#1F2937',lineHeight:1.2}}>{stats.pending}</Typography>
                <Typography sx={{fontSize:'0.68rem',fontWeight:500,color:'#6B7280',lineHeight:1.2}}>Pending</Typography>
              </Box>
            </Box>
            <Box sx={{display:'flex',alignItems:'center',gap:0.5,px:1.25,py:0.5,borderRadius:'8px',border:'1px solid','borderColor':'divider',backgroundColor:'#F5F3FF'}}>
              <Timer sx={{fontSize:13,color:'#8B5CF6'}}/>
              <Box sx={{display:'flex',alignItems:'baseline',gap:0.35}}>
                <Typography sx={{fontSize:'0.85rem',fontWeight:700,color:'#1F2937',lineHeight:1.2}}>{stats.avgDuration!=null?`${stats.avgDuration}`:'\u2014'}</Typography>
                <Typography sx={{fontSize:'0.68rem',fontWeight:500,color:'#6B7280',lineHeight:1.2}}>min avg</Typography>
              </Box>
            </Box>
            <Box sx={{display:'flex',alignItems:'center',gap:0.5,px:1.25,py:0.5,borderRadius:'8px',border:'1px solid','borderColor':'divider',backgroundColor:'#F8FAFC'}}>
              <Schedule sx={{fontSize:13,color:'#6B7280'}}/>
              <Box sx={{display:'flex',alignItems:'baseline',gap:0.35}}>
                <Typography sx={{fontSize:'0.68rem',fontWeight:600,color:'#374151',lineHeight:1.2}}>{stats.generatedAt}</Typography>
              </Box>
            </Box>
          </Box>
        )}

        {/* ─── Export / Action toolbar row ──────────────────────────── */}
        {!loading && data.rows.length > 0 && (
          <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
            <Box sx={{ display: 'flex', gap: 0.25, alignItems: 'center' }}>
              <Tooltip title="Export Excel"><IconButton size="small" onClick={handleExcel} disabled={!filteredRows.length} sx={{ p: 0.4 }}><FileDownload sx={{ fontSize: 15 }} /></IconButton></Tooltip>
              <Tooltip title="Export PDF"><IconButton size="small" onClick={handlePdf} disabled={!filteredRows.length} sx={{ p: 0.4 }}><PictureAsPdf sx={{ fontSize: 15 }} /></IconButton></Tooltip>
              <Tooltip title="Export CSV"><IconButton size="small" onClick={handleCsv} disabled={!filteredRows.length} sx={{ p: 0.4 }}><CsvIcon sx={{ fontSize: 15 }} /></IconButton></Tooltip>
            </Box>
            <Box sx={{ flex: 1 }} />
            <Tooltip title="Refresh">
              <IconButton size="small" onClick={fetchReport} sx={{ p: 0.4 }}>
                <Autorenew sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              {totalCount} record{totalCount !== 1 ? 's' : ''}
            </Typography>
          </Box>
        )}

        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
          <DataTable
            columns={dataTableColumns}
            rows={paginatedRows}
            loading={loading}
            totalCount={totalCount}
            page={page}
            pageSize={ps}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            hideToolbar
            emptyMessage={err ? 'An error occurred while loading the report.' : `No data found for ${cfg.label}. Adjust filters and click Generate.`}
          />
        </Box>
      </Box>
  );
}
