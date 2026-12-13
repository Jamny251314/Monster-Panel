import { useId } from 'react';

// Monster Panel 品牌图标：顶部导航、登录门禁、加载动画共用同一份 SVG。
// 颜色全部取自主题变量，明亮 / 暗夜 / tweakcn 主题会自动换色。
export default function MonsterLogo({ className = 'brand-mark', label = 'Monster Panel 图标' }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const logoId = `mp-logo-${uid}`;
  const faceId = `mp-face-${uid}`;
  return (
    <svg className={className} viewBox="0 0 60 60" role="img" aria-label={label}>
      <defs>
        <linearGradient id={logoId} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--brand-a)" /><stop offset="1" stopColor="var(--brand-b)" /></linearGradient>
        <linearGradient id={faceId} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand-face-a)" /><stop offset="1" stopColor="var(--brand-face-b)" /></linearGradient>
      </defs>
      <path d="M12 9 L8 0 L21 6 Z" fill="var(--brand-face-b)" /><path d="M48 9 L52 0 L39 6 Z" fill="var(--brand-face-b)" />
      <rect x="2" y="4" width="56" height="56" rx="17" fill={`url(#${logoId})`} />
      <rect x="6" y="8" width="48" height="48" rx="14" fill={`url(#${faceId})`} opacity=".55" />
      <circle cx="14" cy="38" r="4.5" fill="var(--brand-cheek)" opacity=".5" /><circle cx="46" cy="38" r="4.5" fill="var(--brand-cheek)" opacity=".5" />
      <g className="mp-eye">
        <ellipse cx="21" cy="27" rx="7.5" ry="8.5" fill="#fff" />
        <g className="mp-pupil-orbit" style={{ transformBox: 'view-box', transformOrigin: '21px 27px' }}>
          <circle cx="24" cy="28" r="3.4" fill="var(--brand-ink)" />
          <circle cx="25.4" cy="26.4" r="1.3" fill="#fff" />
        </g>
      </g>
      <g className="mp-eye">
        <ellipse cx="39" cy="27" rx="7.5" ry="8.5" fill="#fff" />
        <g className="mp-pupil-orbit" style={{ transformBox: 'view-box', transformOrigin: '39px 27px' }}>
          <circle cx="42" cy="28" r="3.4" fill="var(--brand-ink)" />
          <circle cx="43.4" cy="26.4" r="1.3" fill="#fff" />
        </g>
      </g>
      <path d="M15 17 Q21 13 27 17" stroke="var(--brand-brow)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M33 17 Q39 13 45 17" stroke="var(--brand-brow)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M17 40 Q30 55 43 40 Q30 47 17 40 Z" fill="var(--brand-ink)" />
      <path d="M22 43 L25 48 L28 43 Z" fill="#fff" /><path d="M32 43 L35 49 L38 43 Z" fill="#fff" />
    </svg>
  );
}
