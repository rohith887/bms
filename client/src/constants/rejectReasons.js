export const REJECT_REASONS = {
  Loader: ['Wrong Bin Scanned', 'Bin Damaged / Physically Unsuitable', 'QR Code Not Readable', 'Label Mismatch', 'Bin Not Needed at This Time', 'Other'],
  Unloader: ['Wrong Container', 'Wrong Shipment', 'Wrong Destination', 'Visible Damage', 'QR Issue', 'Other'],
  Cleaner: ['Chemical Leakage', 'Heavy Contamination', 'Physical Damage', 'Label Issue', 'Requires Supervisor', 'Other'],
  QA: ['Wrong Bin', 'Wrong Workflow', 'Wrong Department', 'QR Damaged', 'Container Mismatch', 'Other'],
};
