import Bb8Loader from './Bb8Loader.jsx';

export default function StartupLoader() {
  return (
    <div className="startup-loader" role="status" aria-live="polite">
      <Bb8Loader />
      <span className="startup-loader-label">正在加载…</span>
    </div>
  );
}
