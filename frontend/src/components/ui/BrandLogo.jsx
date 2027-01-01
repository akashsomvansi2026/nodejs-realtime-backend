import { APP_CONFIG } from '../../config/env.js';
export function BrandLogo({ size = 34, showText = true }) {
  return <span className="brand-mark">
    <img src={import.meta.env.BASE_URL+'favicon.svg'} width={size} height={size} alt="" />
    {showText && <span className="brand-mark__text">{APP_CONFIG.appName}</span>}
  </span>;
}
