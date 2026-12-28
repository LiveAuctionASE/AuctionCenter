import { Icon, type IconName } from '../atoms/Icon';

export function SummaryStat({
  label,
  value,
  description,
  icon,
  tone = 'info',
}: {
  label: string;
  value: number;
  description: string;
  icon: IconName;
  tone?: 'info' | 'success' | 'warning';
}) {
  return (
    <div className={`surface-panel summary-stat summary-stat-${tone}`}>
      <dt>
        <span className="icon-chip">
          <Icon name={icon} />
        </span>
        {label}
      </dt>
      <dd>
        <strong>{value}</strong>
        <span>{description}</span>
      </dd>
    </div>
  );
}
