// Official Vector Brand Logos for Chinese Banks (via local assets/logos/*.svg)
// and WeChat Pay / Alipay — 100% local, zero external network dependencies.

export function renderInstitutionLogo(institution, size = 34) {
  const s = Number(size) || 34;
  const radius = Math.round(s * 0.27);
  const pad = Math.max(3, Math.round(s * 0.14));
  const imgSize = s - pad * 2;

  const whiteTile = `width:${s}px; height:${s}px; border-radius:${radius}px; background:#FFFFFF; border:0.5px solid rgba(60,60,67,0.16); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden; box-shadow:0 1px 2px rgba(0,0,0,0.04);`;
  const solidTile = bg => `width:${s}px; height:${s}px; border-radius:${radius}px; background:${bg}; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden;`;

  const bankAsset = (file, alt) => `
    <span style="${whiteTile}" aria-hidden="true">
      <img src="./assets/logos/${file}" alt="${alt}" width="${imgSize}" height="${imgSize}" style="width:${imgSize}px; height:${imgSize}px; object-fit:contain; display:block;" />
    </span>
  `;

  if (institution.includes('招商')) return bankAsset('cmb.svg', '招商银行');
  if (institution.includes('民生')) return bankAsset('cmbc.svg', '中国民生银行');
  if (institution.includes('广发')) return bankAsset('cgb.svg', '广发银行');
  if (institution.includes('建设')) return bankAsset('ccb.svg', '中国建设银行');
  if (institution.includes('中国')) return bankAsset('boc.svg', '中国银行');

  // 微信支付 (WeChat Pay)
  if (institution.includes('微信')) {
    return `
      <span style="${solidTile('#07C160')}" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="${s}" height="${s}">
          <path d="M20 9.5 C13.2 9.5, 8 13.9, 8 19.4 C8 22.5, 9.7 25.3, 12.4 27.1 L11.1 31.2 L15.7 28.9 C17.1 29.2, 18.5 29.4, 20 29.4 C26.8 29.4, 32 25.0, 32 19.4 C32 13.9, 26.8 9.5, 20 9.5 Z" fill="#FFFFFF"/>
          <path d="M14.8 19.6 L18.5 23.1 L26.2 15.6" fill="none" stroke="#07C160" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    `;
  }

  // 支付宝 (Alipay)
  if (institution.includes('支付宝')) {
    return `
      <span style="${solidTile('#1677FF')}" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="${s}" height="${s}">
          <path d="M11.5 14.2 H28.5 M20 9.5 V18.5 M13 18.8 H26.8 C25.6 24.4, 20.6 28.4, 12.2 29.5 M15.2 22.2 C19.5 25.4, 25.2 27.8, 31.2 29.2" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    `;
  }

  const ch = institution.slice(0, 1) || '卡';
  return `
    <span style="${solidTile('var(--accent-fill)')} color:#FFFFFF; font-size:${Math.round(s * 0.42)}px; font-weight:700;" aria-hidden="true">${ch}</span>
  `;
}
