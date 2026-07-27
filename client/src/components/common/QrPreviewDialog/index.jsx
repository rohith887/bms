import { useRef } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box, Divider,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import CloseIcon from '@mui/icons-material/Close';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export default function QrPreviewDialog({ open, bin, onClose }) {
  const printRef = useRef(null);

  if (!bin) return null;

  const binCode = bin.Bin_Code || bin.binCode;
  const qrImage = bin.QR_Image || bin.qrImage;
  const qrSrc = qrImage?.startsWith('http') ? qrImage : `${window.location.origin}${qrImage}`;

  const handlePrint = async () => {
    // Pre-fetch QR image as base64 to ensure it's available in the print window
    let qrDataUrl = qrSrc;
    try {
      const response = await fetch(qrSrc);
      const blob = await response.blob();
      qrDataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });
    } catch {
      // Fall back to original URL if fetch fails
    }

    const printWin = window.open('', '_blank', 'width=600,height=700');
    if (!printWin) return;
    printWin.document.write(`
      <html><head><title>QR Label - ${binCode}</title>
      <style>
        body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; font-family: Arial, sans-serif; }
        .label { text-align: center; padding: 20px; }
        .logo { font-size: 14px; font-weight: bold; margin-bottom: 8px; color: #555; }
        .code { font-size: 24px; font-weight: bold; margin: 12px 0; letter-spacing: 2px; }
        .name { font-size: 14px; color: #777; margin-top: 4px; }
        img { width: 280px; height: 280px; }
        @media print { @page { margin: 0; } body { margin: 0; } }
      </style></head><body>
        <div class="label">
          <div class="logo">PBLMS</div>
          <img id="qr-img" src="${qrDataUrl}" alt="${binCode}" />
          <div class="code">${binCode}</div>
          ${bin.Bin_Number ? `<div class="name">${bin.Bin_Number}</div>` : ''}
        </div>
      </body></html>
    `);
    printWin.document.close();

    // Wait for image to be ready, then print
    const triggerPrint = () => {
      setTimeout(() => {
        printWin.focus();
        printWin.print();
      }, 200);
    };

    const img = printWin.document.getElementById('qr-img');
    if (img && img.complete && img.naturalWidth > 0) {
      triggerPrint();
    } else if (img) {
      img.onload = triggerPrint;
      img.onerror = triggerPrint;
    } else {
      triggerPrint();
    }

    // Close only after print completes
    printWin.onafterprint = () => {
      printWin.close();
    };
  };

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = qrSrc;
    a.download = `${binCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ textAlign: 'center', pb: 1 }}>
        Bin Created Successfully
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ textAlign: 'center', py: 3 }}>
        <Box
          ref={printRef}
          sx={{
            display: 'inline-block',
            p: 2,
            border: '1px solid',
            borderColor: 'grey.200',
            borderRadius: 2,
            bgcolor: 'white',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 600 }}>
            PBLMS
          </Typography>
          {qrSrc && (
            <Box
              component="img"
              src={qrSrc}
              alt={binCode}
              sx={{ width: 200, height: 200, display: 'block', mx: 'auto' }}
            />
          )}
          <Typography variant="h6" sx={{ mt: 1.5, fontWeight: 700, letterSpacing: 2 }}>
            {binCode}
          </Typography>
          {bin.Bin_Number && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {bin.Bin_Number}
            </Typography>
          )}
        </Box>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ justifyContent: 'center', gap: 1, px: 3, pb: 2 }}>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={handleDownload}
          size="medium"
        >
          Download QR
        </Button>
        <Button
          variant="outlined"
          startIcon={<PrintIcon />}
          onClick={handlePrint}
          size="medium"
        >
          Print QR
        </Button>
        <Button
          variant="contained"
          startIcon={<CloseIcon />}
          onClick={onClose}
          size="medium"
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
