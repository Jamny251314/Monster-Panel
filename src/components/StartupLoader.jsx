import MonsterLogo from './MonsterLogo.jsx';

export default function StartupLoader() {
  return (
    <div className="startup-loader" role="status" aria-live="polite">
      <span className="startup-loader-stage" aria-hidden="true">
        <span className="startup-loader-halo" />
        <span className="startup-loader-ring" />
        <MonsterLogo className="startup-loader-logo" label="Monster Panel" />
      </span>
      <span className="startup-loader-label">
        正在加载
        <span className="startup-loader-dots" aria-hidden="true"><i /><i /><i /></span>
      </span>
    </div>
  );
}
