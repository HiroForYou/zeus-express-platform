import { PAYMENT_LABELS, STATUS_LABELS } from '../lib/status';
import './StatusBadge.css';

interface Props {
  value: string;
  kind?: 'shipment' | 'payment';
}

/** Colored pill. The text always carries the meaning, color only reinforces it. */
export default function StatusBadge({ value, kind = 'shipment' }: Props) {
  const labels = kind === 'shipment' ? STATUS_LABELS : PAYMENT_LABELS;
  return <span className={`badge badge-${kind}-${value}`}>{labels[value] ?? value}</span>;
}
