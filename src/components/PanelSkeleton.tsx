export interface PanelSkeletonProps {
  compact?: boolean;
}

export default function PanelSkeleton({ compact = false }: PanelSkeletonProps) {
  return (
    <div
      className="panel-card"
      role="status"
      aria-busy="true"
      style={{
        margin: compact ? 8 : 14,
        padding: compact ? 14 : 20,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div
        style={{
          height: 18,
          width: '48%',
          borderRadius: 6,
          background: 'var(--border-light)',
          opacity: 0.7,
        }}
      />
      <div
        style={{
          height: 12,
          width: '82%',
          borderRadius: 6,
          background: 'var(--border-light)',
          opacity: 0.55,
        }}
      />
      <div
        style={{
          height: compact ? 64 : 110,
          width: '100%',
          borderRadius: 10,
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-light)',
        }}
      />
    </div>
  );
}
