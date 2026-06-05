export function buildSmsBody(person) {
  const p = person;
  const mapUrl = p.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        p.address + (p.room ? ' ' + p.room : '')
      )}`
    : '';

  const lines = [
    '【緊急通報】',
    '',
    `■ 氏名：${p.name || '—'}（${p.kana || '—'}）`,
    `■ 生年月日：${p.birth || '—'} / 性別：${p.gender || '—'}`,
    '',
    `■ 住所：${p.address || '—'}${p.room ? ' ' + p.room : ''}`,
    mapUrl ? `■ 地図：${mapUrl}` : null,
    `■ 電話：${p.tel || '—'}`,
    '',
    `■ 家族構成：${p.family || '—'}`,
    `■ 緊急連絡先：${p.emergency || '—'}`,
    '',
    `■ かかりつけ医：${p.doctor || '—'}`,
    `■ 搬送希望病院：${p.hospital || '—'}`,
    '',
    `■ 既往歴・持病：${p.history || '—'}`,
    `■ 服用薬：${p.meds || '—'}`,
    `■ アレルギー：${p.allergy || '—'}`,
    `■ 血液型：${p.blood || '—'}`,
    p.notes ? `■ 特記事項：${p.notes}` : null,
  ].filter(l => l !== null);

  return lines.join('\n');
}
