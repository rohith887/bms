import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ReplayIcon from '@mui/icons-material/Replay';

/**
 * PBLMS — Error Boundary
 *
 * Catches unhandled render errors. Shows friendly recovery UI with
 * "Return to Scanner" and "Restart Workflow" options for operator pages.
 *
 * Props:
 *   variant — 'operator' (default) shows scanner recovery buttons
 *             'admin'    shows generic recovery buttons
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // ALWAYS log — this is the ONLY way to capture the exception that triggers "Something unexpected happened"
    console.error('[PBLMS:ErrorBoundary] Exception caught:', error);
    console.error('[PBLMS:ErrorBoundary] Component stack:', errorInfo?.componentStack);
    // Persist to sessionStorage so it can be read after page recovery
    try {
      sessionStorage.setItem('pblms_last_error', JSON.stringify({
        message: error?.message,
        stack: error?.stack,
        componentStack: errorInfo?.componentStack,
        timestamp: new Date().toISOString(),
        url: window.location.href,
      }));
    } catch {}
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReturnToDashboard = () => {
    this.setState({ hasError: false, error: null });
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  handleReturnToScanner = () => {
    this.setState({ hasError: false, error: null });
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const scannerPath = path.substring(0, path.lastIndexOf('/')) + '/dashboard';
      window.location.href = scannerPath;
    }
  };

  isOperator() {
    return this.props.variant !== 'admin';
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '100vh',
            p: 3,
            textAlign: 'center',
          }}
        >
          <ErrorOutlineIcon sx={{ fontSize: 64, color: 'error.main', mb: 2 }} />
          <Typography variant="h4" gutterBottom>
            Something unexpected happened
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3, maxWidth: 480 }}>
            {this.isOperator()
              ? 'An unexpected error occurred. You can return to the scanner or restart your workflow without losing data.'
              : 'An unexpected error occurred. Please try again or return to the dashboard.'}
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
            {this.isOperator() && (
              <Button
                variant="contained"
                onClick={this.handleReturnToScanner}
                sx={{ minHeight: 56, minWidth: 200 }}
              >
                Return to Scanner
              </Button>
            )}
            <Button
              variant="contained"
              startIcon={<ReplayIcon />}
              onClick={this.handleReset}
              sx={{ minHeight: 56, minWidth: 200 }}
            >
              {this.isOperator() ? 'Restart Workflow' : 'Try Again'}
            </Button>
          </Box>
          <Button
            variant="text"
            color="inherit"
            onClick={this.handleReturnToDashboard}
            sx={{ mt: 2 }}
          >
            Return to Dashboard
          </Button>
          {this.state.error && (
            <Box
              sx={{
                mt: 3,
                p: 2,
                maxWidth: 600,
                backgroundColor: 'grey.100',
                borderRadius: 1,
                textAlign: 'left',
                overflow: 'auto',
              }}
            >
              <Typography variant="caption" component="pre" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {this.state.error.message}
              </Typography>
            </Box>
          )}
        </Box>
      );
    }

    return this.props.children;
  }
}