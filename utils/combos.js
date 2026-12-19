// Price a built combo the way the API does (ecom-api product/usecase/combo_builder.go ExpandCombo), so the bag
// shows what checkout will charge. Kept in step with ecom-admin services/combos.js.

const r2 = (n) => Math.round(n * 100) / 100

/**
 * Price qty of a built combo the way the API does (product/usecase/combo_builder.go ExpandCombo), so a till's
 * total matches what the sale is charged. build: { pricing, price, percent, picks: [{ group, variant_id, sale_price }] }
 * Returns { gross, saving, total, lines: [{ variant_id, gross, saving }] }.
 */
export const comboPrice = (build, qty = 1) => {
  const lines = []
  for (const p of build.picks) {
    const at = lines.find((l) => l.group === p.group && l.variant_id === p.variant_id)
    if (at) at.picks++
    else lines.push({ group: p.group, variant_id: p.variant_id, sale: p.sale_price, picks: 1 })
  }
  let gross = 0
  for (const l of lines) { l.gross = r2(l.sale * l.picks * qty); gross += l.gross }
  gross = r2(gross)
  let saving = 0
  if (build.pricing === 'percent') {
    for (const l of lines) { l.saving = r2(l.gross * build.percent / 100); saving += l.saving }
  } else {
    saving = Math.max(0, r2(gross - build.price * qty))
    let left = saving
    lines.forEach((l, i) => {
      l.saving = i === lines.length - 1 || gross === 0 ? r2(Math.min(Math.max(left, 0), l.gross)) : r2(saving * l.gross / gross)
      left = r2(left - l.saving)
    })
  }
  saving = r2(lines.reduce((n, l) => n + l.saving, 0))
  return { gross, saving, total: r2(gross - saving), lines: lines.map(({ variant_id, gross, saving }) => ({ variant_id, gross, saving })) }
}

/** An order's lines with built combos grouped: [{ combo: { key, title, qty, total, saving } | null, lines }] */
export const groupOrderLines = (lines = []) => {
  const out = []
  const at = {}
  for (const p of lines) {
    if (!p.combo_key) { out.push({ combo: null, lines: [p] }); continue }
    if (!at[p.combo_key]) {
      at[p.combo_key] = { combo: { key: p.combo_key, title: p.combo_title || 'Combo', qty: p.combo_qty || 1, total: 0, saving: 0 }, lines: [] }
      out.push(at[p.combo_key])
    }
    const g = at[p.combo_key]
    g.lines.push(p)
    g.combo.total = r2(g.combo.total + (p.total_amount || 0))
    g.combo.saving = r2(g.combo.saving + (p.discount || 0))
  }
  return out
}
