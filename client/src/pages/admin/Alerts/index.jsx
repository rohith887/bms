import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Box, TextField, MenuItem, Button, Typography, Chip,
  Paper, Grid, Tooltip, Alert,
  Drawer, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions,Divider
} from '@mui/material';
import {
  CheckCircle as AcknowledgeIcon,
  TaskAlt as ResolveIcon,
  PersonAdd as AssignIcon,
  Visibility as ViewIcon,
  Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
  Refresh as RefreshIcon,
  Search as SearchIcon,
  ErrorOutline as CriticalIcon,
  Warning as HighIcon,
  InfoOutlined as MediumIcon,
  LowPriority as LowIcon,
  AccessTime as AccessTimeIcon,
  FileDownload as FileDownloadIcon,
  PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import DataTable from '../../../components/common/DataTable';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import useAuth from '../../../hooks/useAuth';
import alertService from '../../../services/alertService';
import dashboardService from '../../../services/dashboardService';

const C = { primary:'#0F4C81', success:'#2E7D32', warning:'#EF6C00', error:'#C62828', info:'#1565C0', purple:'#7B1FA2', teal:'#00838F', grey:'#607080' };

const SEVERITY_CONFIG = {
  Critical: { bg:'#FFEBEE', color:'#C62828', icon:CriticalIcon, order:0 },
  High:     { bg:'#FFF3E0', color:'#E65100', icon:HighIcon, order:1 },
  Medium:   { bg:'#E3F0FF', color:'#0F4C81', icon:MediumIcon, order:2 },
  Low:      { bg:'#F5F5F5', color:'#757575', icon:LowIcon, order:3 },
  Info:     { bg:'#F5F5F5', color:'#757575', icon:LowIcon, order:4 },
  Warning:  { bg:'#FFF3E0', color:'#E65100', icon:HighIcon, order:2 },
};

const SEVERITY_OPTIONS = ['Critical','High','Warning','Medium','Low'];
const STATUS_OPTIONS = [{value:'active',label:'Active'},{value:'acknowledged',label:'Acknowledged'},{value:'resolved',label:'Resolved'}];

function fmtDateTime(ts) { if(!ts)return'\u2014'; const d=new Date(ts); return `${d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})} ${d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}`; }
function fmtAge(ts) { if(!ts)return''; const diff=Math.round((Date.now()-new Date(ts).getTime())/60000); if(diff<60)return`${diff}m`; const h=Math.floor(diff/60); if(h<24)return`${h}h`; return`${Math.floor(h/24)}d`; }
function alertStatus(a) { if(a.Resolved_At)return{label:'Resolved',color:'success'}; if(a.Acknowledged_At)return{label:'Acknowledged',color:'info'}; return{label:'Active',color:'error'}; }

export default function Alerts() {
  const {user,logout}=useAuth(); const nav=useNavigate();
  const [alerts,setAlerts]=useState([]);
  const [loading,setLoading]=useState(false); const [err,setErr]=useState('');
  const [page,setPage]=useState(0); const [ps,setPs]=useState(25);
  const [drawerAlert,setDrawerAlert]=useState(null);
  const [ack,setAck]=useState(null); const [resolve,setResolve]=useState(null);
  const [assignDlg,setAssignDlg]=useState(null); const [assignUid,setAssignUid]=useState('');
  const [f,setF]=useState({severity:'',status:'active',category:'',fromDate:'',toDate:'',search:''});
  const [users,setUsers]=useState([]);
  const [summary,setSummary]=useState({critical:0,high:0,medium:0,low:0,open:0,resolvedToday:0});

  useEffect(()=>{
    import('../../../services/authService').then(m=>m.default.getUsers?.().then(r=>setUsers(r?.data?.data||[])).catch(()=>{}));
    alertService.getSeverityCounts().then(r=>{
      const d=(r.data?.data||[]).reduce((acc,row)=>{if(row.Severity)acc[row.Severity.toLowerCase()]=row.cnt;return acc;},{});
      setSummary(p=>({...p,critical:d.critical||0,high:(d.high||0)+(d.warning||0),medium:d.medium||0,low:(d.low||0)+(d.info||0)}));
    }).catch(()=>{});
    dashboardService.getAdminDashboard().then(r=>{
      const d=r.data?.data||{}; const k=d.kpis||{};
      setSummary(p=>({...p,open:k.active_alerts||0,resolvedToday:k.completed_today||0}));
    }).catch(()=>{});
  },[]);

  const fetchData=useCallback(async(filt)=>{setErr('');setLoading(true);try{const res=await alertService.getAlerts({severity:filt.severity||undefined,status:filt.status||undefined,alertType:filt.category||undefined,fromDate:filt.fromDate||undefined,toDate:filt.toDate||undefined,search:filt.search||undefined});setAlerts(res.data?.data||[]);}catch(e){setErr(e.response?.data?.error?.message||'Failed');setAlerts([]);}finally{setLoading(false);}},[]);

  useEffect(()=>{const def={severity:'',status:'active',category:'',fromDate:'',toDate:'',search:''};setF(def);fetchData(def);},[]); // eslint-disable-line react-hooks/exhaustive-deps

  const isFirst=useRef(true);
  useEffect(()=>{if(isFirst.current){isFirst.current=false;return;}setPage(0);fetchData(f);},[f.severity,f.status,f.category,f.search]);
  const handleAck=async()=>{if(!ack)return;try{await alertService.acknowledgeAlert(ack);fetchData(f);}catch(e){setErr(e.response?.data?.error?.message||'Failed');}finally{setAck(null);}};
  const handleResolve=async()=>{if(!resolve)return;try{await alertService.resolveAlert(resolve);fetchData(f);}catch(e){setErr(e.response?.data?.error?.message||'Failed');}finally{setResolve(null);}};
  const handleAssign=async()=>{if(!assignDlg||!assignUid)return;try{await alertService.assignAlert(assignDlg,parseInt(assignUid,10));fetchData(f);}catch(e){setErr(e.response?.data?.error?.message||'Failed');}finally{setAssignDlg(null);setAssignUid('');}};
  const handleUnassign=async(id)=>{try{await alertService.assignAlert(id,null);fetchData(f);}catch(e){setErr(e.response?.data?.error?.message||'Failed');}};

  const [search, setSearch] = useState('');

  const filteredAlerts = useMemo(() => {
    if (!search.trim()) return alerts;
    const q = search.toLowerCase();
    return alerts.filter(a =>
      (a.Alert_Type || '').toLowerCase().includes(q) ||
      (a.Alert_Message || '').toLowerCase().includes(q) ||
      (a.Bin_Number || '').toLowerCase().includes(q) ||
      (a.assigned_to_name || '').toLowerCase().includes(q) ||
      (a.Severity || '').toLowerCase().includes(q)
    );
  }, [alerts, search]);

  const paginated = filteredAlerts.slice(page * ps, (page + 1) * ps);
  const total = filteredAlerts.length;

  const summaryCards=[
    {label:'Critical',value:summary.critical,color:C.error,bg:'#FFEBEE'},
    {label:'High',value:summary.high,color:C.warning,bg:'#FFF3E0'},
    {label:'Medium',value:summary.medium,color:C.info,bg:'#E3F0FF'},
    {label:'Low',value:summary.low,color:C.grey,bg:'#F5F5F5'},
    {label:'Open',value:summary.open,color:C.error,bg:'#FFEBEE'},
    {label:'Resolved Today',value:summary.resolvedToday,color:C.success,bg:'#E8F5E9'},
  ];

  const handleExcel=()=>{const data=alerts.map(a=>({Type:(a.Alert_Type||'').replace(/_/g,' '),Priority:a.Severity||'',Status:alertStatus(a).label,Message:a.Alert_Message||'',Bin:a.Bin_Number||'',Assigned:a.assigned_to_name||'',Created:fmtDateTime(a.Created_At),Age:fmtAge(a.Created_At)}));const ws=XLSX.utils.json_to_sheet(data);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Alerts');XLSX.writeFile(wb,'PBLMS_Alerts.xlsx');};
  const handlePdf=()=>{const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});doc.setFontSize(7);doc.text('Alerts — PBLMS',14,10);const head=[['Type','Priority','Status','Message','Bin','Assigned','Created','Age']];const body=alerts.map(a=>[(a.Alert_Type||'').replace(/_/g,' '),a.Severity||'',alertStatus(a).label,a.Alert_Message||'',a.Bin_Number||'',a.assigned_to_name||'',fmtDateTime(a.Created_At),fmtAge(a.Created_At)]);doc.autoTable({head,body,startY:14,styles:{fontSize:5},headStyles:{fontSize:5,fillColor:[15,76,129]}});doc.save('PBLMS_Alerts.pdf');};

  const dtColumns = useMemo(() => [
    { key: 'Created_At', label: 'Time', minWidth: 150, render: (row) => <Typography variant="caption" sx={{fontSize:'0.8125rem',whiteSpace:'nowrap'}}>{fmtDateTime(row.Created_At)}</Typography> },
    { key: 'Severity', label: 'Priority', minWidth: 90, render: (row) => {
      const sev = SEVERITY_CONFIG[row.Severity] || SEVERITY_CONFIG.Low;
      const SevIco = sev.icon;
      return <Chip label={row.Severity||'Low'} size="small" icon={<Box component={SevIco} sx={{fontSize:11,color:sev.color,ml:'6px!important'}}/>} sx={{height:20,fontSize:'0.7rem',fontWeight:600,bgcolor:sev.bg,color:sev.color,'& .MuiChip-icon':{color:sev.color}}}/>;
    }},
    { key: 'Alert_Type', label: 'Category', minWidth: 140, render: (row) => <Typography variant="caption" sx={{fontSize:'0.8125rem',fontWeight:500}}>{(row.Alert_Type||'').replace(/_/g,' ')}</Typography> },
    { key: 'user_name', label: 'User', minWidth: 120, render: (row) => <Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{row.user_name||'\u2014'}</Typography> },
    { key: 'Bin_Number', label: 'Bin Number', minWidth: 100, render: (row) => row.Bin_Number ? <Chip label={row.Bin_Number} size="small" variant="outlined" sx={{height:18,fontSize:'0.7rem',fontWeight:500}}/> : <Typography variant="caption" color="text.disabled" sx={{fontSize:'0.8125rem'}}>{'\u2014'}</Typography> },
    { key: 'Alert_Message', label: 'Message', minWidth: 200, render: (row) => (
      <Tooltip title={row.Alert_Message||''} placement="bottom-start" slotProps={{tooltip:{sx:{maxWidth:450,fontSize:'0.75rem',whiteSpace:'pre-wrap',wordBreak:'break-word'}}}}
      ><Box onClick={()=>setDrawerAlert(row)} sx={{cursor:'pointer',overflow:'hidden',maxWidth:'100%'}}>
        <Typography variant="caption" sx={{fontSize:'0.8125rem',display:'block',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{row.Alert_Message||'\u2014'}</Typography>
      </Box></Tooltip>
    )},
    { key: '_status', label: 'Status', minWidth: 100, render: (row) => { const st = alertStatus(row); return <Chip label={st.label} size="small" color={st.color} variant="outlined" sx={{height:18,fontSize:'0.7rem',fontWeight:600}}/>; } },
    { key: 'age', label: 'Age', minWidth: 60, render: (row) => { const age = fmtAge(row.Created_At); return <Box sx={{display:'flex',alignItems:'center',gap:0.5}}><AccessTimeIcon sx={{fontSize:11,color:age.includes('d')?C.error:age.includes('h')?C.warning:C.grey}}/><Typography variant="caption" sx={{fontSize:'0.8125rem',fontWeight:600,color:age.includes('d')?C.error:'text.primary'}}>{age||'<1m'}</Typography></Box>; } },
    { key: 'assigned_to_name', label: 'Assigned To', minWidth: 120, render: (row) => row.assigned_to_name ? <Box sx={{display:'flex',alignItems:'center',gap:0.25}}><Typography variant="caption" sx={{fontSize:'0.8125rem'}}>{row.assigned_to_name}</Typography><Tooltip title="Unassign"><IconButton size="small" onClick={(e)=>{e.stopPropagation();handleUnassign(row.Alert_ID);}} sx={{p:0.25}}><CloseIcon sx={{fontSize:12}}/></IconButton></Tooltip></Box> : <Typography variant="caption" color="text.disabled" sx={{fontSize:'0.8125rem'}}>Unassigned</Typography> },
    { key: 'actions', label: 'Actions', minWidth: 130, render: (row) => (
      <Box sx={{display:'flex',gap:0.25}} onClick={(e) => e.stopPropagation()}>
        <Tooltip title="View"><IconButton size="small" onClick={()=>setDrawerAlert(row)}><ViewIcon sx={{fontSize:15}}/></IconButton></Tooltip>
        <Tooltip title="Assign"><IconButton size="small" onClick={()=>{setAssignDlg(row.Alert_ID);setAssignUid('');}}><AssignIcon sx={{fontSize:15}}/></IconButton></Tooltip>
        {!row.Acknowledged_At&&<Tooltip title="Acknowledge"><IconButton size="small" onClick={()=>setAck(row.Alert_ID)}><AcknowledgeIcon sx={{fontSize:15,color:'success.main'}}/></IconButton></Tooltip>}
        {row.Acknowledged_At&&!row.Resolved_At&&<Tooltip title="Resolve"><IconButton size="small" onClick={()=>setResolve(row.Alert_ID)}><ResolveIcon sx={{fontSize:15,color:'info.main'}}/></IconButton></Tooltip>}
      </Box>
    )},
  ], []);

  const handleSearchChange = useCallback((value) => {
    setSearch(value);
    setPage(0);
  }, []);

  const handlePageChange = useCallback((_, newPage) => { setPage(newPage); }, []);
  const handlePageSizeChange = useCallback((e) => { setPs(Number(e.target.value)); setPage(0); }, []);

  return (
      <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>

        <Box sx={{flexShrink:0,display:'flex',alignItems:'center',justifyContent:'space-between',mb:1.5,flexWrap:'wrap',gap:1}}>
          <Box>
            <Typography sx={{fontWeight:700,fontSize:'0.95rem'}}>Alert Center</Typography>
            <Typography variant="caption" color="text.secondary" sx={{fontSize:'0.7rem'}}>Enterprise incident management and operational alerts</Typography>
          </Box>
          <Box sx={{display:'flex',gap:0.75,alignItems:'center'}}>
            <Button size="small" variant="outlined" startIcon={<ArrowBackIcon sx={{fontSize:15}}/>} onClick={()=>nav('/admin/dashboard')} sx={{fontSize:'0.68rem',py:0.3}}>Back</Button>
            <Tooltip title="Refresh"><IconButton size="small" onClick={()=>fetchData(f)}><RefreshIcon sx={{fontSize:17}}/></IconButton></Tooltip>
          </Box>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={1} alignItems="stretch" sx={{flexShrink:0,mb:1.5}}>
          {summaryCards.map(c=>(<Grid item xs={6} sm={4} md={2} lg={1.7} key={c.label}>
            <Paper sx={{p:1.5,textAlign:'center',bgcolor:c.bg,borderRadius:1.5,border:'1px solid',borderColor:`${c.color}20`,display:'flex',flexDirection:'column',height:'100%',justifyContent:'center'}}>
              <Typography sx={{fontSize:'1.3rem',fontWeight:800,color:c.color}}>{c.value}</Typography>
              <Typography sx={{fontSize:'0.58rem',color:C.grey,textTransform:'uppercase',letterSpacing:'0.04em',fontWeight:600}}>{c.label}</Typography>
            </Paper>
          </Grid>))}
        </Grid>

        {/* Filters */}
        <Paper variant="outlined" sx={{flexShrink:0,mb:1.5,p:1.5,borderRadius:1.5}}>
          <Grid container spacing={1} alignItems="flex-end">
            <Grid item xs={6} sm={3} md={2}>
              <TextField select label="Priority" fullWidth size="small"
                InputLabelProps={{shrink:true}}
                SelectProps={{displayEmpty:true}}
                value={f.severity}
                onChange={e=>{const v=e.target.value;setF(p=>({...p,severity:v}));}}
                sx={{'& .MuiInputBase-root':{fontSize:'0.7rem'}}}>
                <MenuItem value="">All</MenuItem>{SEVERITY_OPTIONS.map(s=><MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField select label="Status" fullWidth size="small"
                InputLabelProps={{shrink:true}}
                SelectProps={{displayEmpty:true}}
                value={f.status}
                onChange={e=>{const v=e.target.value;setF(p=>({...p,status:v}));}}
                sx={{'& .MuiInputBase-root':{fontSize:'0.7rem'}}}>
                <MenuItem value="">All</MenuItem>{STATUS_OPTIONS.map(s=><MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}</TextField>
            </Grid>
            <Grid item xs={6} sm={3} md={2}>
              <TextField select label="Category" fullWidth size="small"
                InputLabelProps={{shrink:true}}
                SelectProps={{displayEmpty:true}}
                value={f.category}
                onChange={e=>{const v=e.target.value;setF(p=>({...p,category:v}));}}
                sx={{'& .MuiInputBase-root':{fontSize:'0.7rem'}}}>
                <MenuItem value="">All</MenuItem><MenuItem value="QA_FAILURE">QA Failure</MenuItem><MenuItem value="AWAITING_CLEANING">Awaiting Cleaning</MenuItem><MenuItem value="CLEANING_COMPLETED">Cleaning Completed</MenuItem><MenuItem value="AWAITING_REINSPECTION">Awaiting Reinspection</MenuItem><MenuItem value="CAPACITY_EXCEEDED">Capacity Exceeded</MenuItem><MenuItem value="WORKFLOW_EXCEPTION">Workflow Exception</MenuItem><MenuItem value="INVALID_QR">Invalid QR</MenuItem><MenuItem value="SESSION_RECOVERY">Session Recovery</MenuItem><MenuItem value="WORKFLOW_VALIDATION_FAILURE">Workflow Validation Failure</MenuItem><MenuItem value="LOADING_OVERDUE">Loading Overdue</MenuItem><MenuItem value="UNLOADING_OVERDUE">Unloading Overdue</MenuItem><MenuItem value="CLEANING_OVERDUE">Cleaning Overdue</MenuItem><MenuItem value="QA_OVERDUE">QA Overdue</MenuItem><MenuItem value="BIN_IDLE">Bin Idle</MenuItem><MenuItem value="STALE_SESSION">Stale Session</MenuItem><MenuItem value="STALE_REINSPECTION">Stale Reinspection</MenuItem></TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{display:'flex',gap:0.5,alignItems:'flex-end'}}>
                <Button size="small" variant="text" onClick={()=>{setF({severity:'',status:'active',category:'',fromDate:'',toDate:'',search:''});}} sx={{fontSize:'0.65rem',whiteSpace:'nowrap'}}>Reset</Button>
              </Box>
            </Grid>
          </Grid>
        </Paper>

        <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {err && <Alert severity="error" sx={{mb:1.5,'& .MuiAlert-message':{fontSize:'0.72rem'}}}>{err}</Alert>}

        <DataTable
          columns={dtColumns}
          rows={paginated}
          loading={loading}
          totalCount={total}
          page={page}
          pageSize={ps}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          search={search}
          onSearchChange={handleSearchChange}
          onRefresh={() => fetchData(f)}
          emptyMessage={alerts.length === 0 && !loading ? 'No alerts match your current filters.' : undefined}
          emptyIcon={<AcknowledgeIcon sx={{fontSize:40,color:'success.main'}}/>}
          toolbar={
            filteredAlerts.length > 0 && (
              <Box sx={{display:'flex',gap:0.25,alignItems:'center'}}>
                <Tooltip title="Export Excel"><IconButton size="small" onClick={handleExcel} sx={{p:0.5}}><FileDownloadIcon sx={{fontSize:16}}/></IconButton></Tooltip>
                <Tooltip title="Export PDF"><IconButton size="small" onClick={handlePdf} sx={{p:0.5}}><PdfIcon sx={{fontSize:16}}/></IconButton></Tooltip>
              </Box>
            )
          }
        />
        </Box>

        {/* Detail Drawer */}
        <Drawer anchor="right" open={Boolean(drawerAlert)} onClose={()=>setDrawerAlert(null)} PaperProps={{sx:{width:{xs:'100%',sm:520},p:0}}}>
          {drawerAlert&&(()=>{const a=drawerAlert;const sev=SEVERITY_CONFIG[a.Severity]||SEVERITY_CONFIG.Low;const st=alertStatus(a);return(<Box><Box sx={{p:2,borderBottom:'1px solid',borderColor:'divider',bgcolor:'#F8FAFD',display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}><Box><Typography variant="overline" sx={{fontSize:'0.6rem',fontWeight:700,color:'text.secondary',letterSpacing:'0.08em'}}>Alert Detail</Typography><Box sx={{display:'flex',alignItems:'center',gap:1,mt:0.5}}><Chip label={a.Severity||'Low'} size="small" sx={{height:20,fontSize:'0.6rem',fontWeight:600,bgcolor:sev.bg,color:sev.color}}/><Typography variant="h6" sx={{fontWeight:700,fontSize:'0.85rem'}}>{(a.Alert_Type||'').replace(/_/g,' ')}</Typography><Chip label={st.label} size="small" color={st.color} variant="outlined" sx={{height:20,fontSize:'0.58rem',fontWeight:600}}/></Box></Box><IconButton size="small" onClick={()=>setDrawerAlert(null)}><CloseIcon sx={{fontSize:18}}/></IconButton></Box><Box sx={{p:2}}><Grid container spacing={1.5}><Grid item xs={12}><Box><Typography variant="caption" color="text.secondary" sx={{fontSize:'0.8125rem'}}>Message</Typography><Typography variant="caption" sx={{fontSize:'0.67rem',fontWeight:500,display:'block',maxHeight:120,overflowY:'auto',pr:0.5,wordBreak:'break-word',whiteSpace:'pre-wrap'}}>{a.Alert_Message||'\u2014'}</Typography></Box></Grid><Grid item xs={6}><Label label="Created" value={fmtDateTime(a.Created_At)}/></Grid><Grid item xs={6}><Label label="Age" value={fmtAge(a.Created_At)||'<1m'}/></Grid><Grid item xs={6}><Label label="Priority" value={a.Severity||'Low'}/></Grid><Grid item xs={6}><Label label="Bin Number" value={a.Bin_Number||'\u2014'} mono={!!a.Bin_Number}/></Grid><Grid item xs={6}><Label label="Triggered By" value={a.user_name||'\u2014'}/></Grid><Grid item xs={6}><Label label="Assigned To" value={a.assigned_to_name||'Unassigned'}/></Grid><Grid item xs={6}><Label label="Acknowledged By" value={a.acknowledged_by_name||(a.Acknowledged_At?'System':'\u2014')}/></Grid><Grid item xs={6}><Label label="Acknowledged" value={a.Acknowledged_At?fmtDateTime(a.Acknowledged_At):'Not yet'} mono={!!a.Acknowledged_At}/></Grid><Grid item xs={6}><Label label="Resolved" value={a.Resolved_At?fmtDateTime(a.Resolved_At):'Not yet'} mono={!!a.Resolved_At}/></Grid>{a.Recommended_Action&&<Grid item xs={12}><Label label="Recommended Action" value={a.Recommended_Action}/></Grid>}</Grid><Box sx={{mt:2,display:'flex',gap:1,flexWrap:'wrap'}}><Button size="small" variant="outlined" onClick={()=>navigator.clipboard.writeText(a.Alert_Message||'')} sx={{fontSize:'0.8125rem'}}><Typography variant="caption" sx={{fontSize:'0.7rem'}}>Copy Message</Typography></Button>{!a.Acknowledged_At&&<Button size="small" variant="contained" color="success" startIcon={<AcknowledgeIcon/>} onClick={()=>{setAck(a.Alert_ID);setDrawerAlert(null);}}>Acknowledge</Button>}{a.Acknowledged_At&&!a.Resolved_At&&<Button size="small" variant="contained" color="info" startIcon={<ResolveIcon/>} onClick={()=>{setResolve(a.Alert_ID);setDrawerAlert(null);}}>Resolve</Button>}</Box></Box></Box>)})()}
        </Drawer>

        <ConfirmationDialog open={ack!==null} title="Acknowledge Alert" message="Mark this alert as acknowledged?" severity="info" confirmLabel="Acknowledge" onConfirm={handleAck} onCancel={()=>setAck(null)}/>
        <ConfirmationDialog open={resolve!==null} title="Resolve Alert" message="Mark this alert as resolved?" severity="info" confirmLabel="Resolve" onConfirm={handleResolve} onCancel={()=>setResolve(null)}/>

        <Dialog open={assignDlg!==null} onClose={()=>setAssignDlg(null)} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            Assign Alert
            <IconButton size="small" onClick={()=>setAssignDlg(null)} aria-label="Close"><CloseIcon fontSize="small" /></IconButton>
          </DialogTitle>
          <Divider />
          <DialogContent><TextField select label="Assign To" fullWidth size="small" value={assignUid} onChange={e=>setAssignUid(e.target.value)}><MenuItem value="">Select user</MenuItem>{users.map(u=><MenuItem key={u.User_ID||u.user_id} value={u.User_ID||u.user_id}>{u.Full_Name||u.full_name}</MenuItem>)}</TextField></DialogContent>
          <Divider />
          <DialogActions sx={{ px: 3, pb: 1.5, gap: 1 }}>
            <Button onClick={()=>setAssignDlg(null)} color="inherit" sx={{ minHeight: 36 }}>Cancel</Button>
            <Button variant="contained" onClick={handleAssign} disabled={!assignUid} sx={{ minHeight: 36 }}>Assign</Button>
          </DialogActions>
        </Dialog>
      </Box>
  );
}

function Label({label,value,mono}){return(<Box><Typography variant="caption" color="text.secondary" sx={{fontSize:'0.8125rem'}}>{label}</Typography><Typography variant="caption" sx={{fontSize:'0.67rem',fontWeight:500,fontFamily:mono?'monospace':undefined,display:'block'}}>{value}</Typography></Box>);}
