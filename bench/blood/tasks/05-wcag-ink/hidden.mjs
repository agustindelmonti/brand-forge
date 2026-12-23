import assert from 'node:assert/strict'

export const cases = {
  'ink and contrast follow WCAG': async ({ start }) => {
    const { call } = await start()
    const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    const luminance = hex => {
      const full = hex.length === 4 ? [...hex.slice(1)].map(d => d + d).join('') : hex.slice(1)
      const [r, g, b] = [0, 2, 4].map(i => linear(parseInt(full.slice(i, i + 2), 16) / 255))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)
    const colors = ['#000000', '#FFF', '#F00', '#FF0000', '#0F0', '#00F', '#777777', '#767676', '#757575', '#0A0A0A', '#8D8D8D', '#22C55E', '#ABC', '#0F172A']
    for (const hex of colors) {
      const { body } = await call('POST', '/palette/parse', { text: `${hex} base` })
      const [swatch] = body.swatches
      const [dark, white] = [contrast(hex, '#0B0B0F'), contrast(hex, '#FFFFFF')]
      assert.deepEqual([swatch.hex, swatch.role], [hex, 'base'])
      assert.equal(swatch.ink, dark >= white ? '#0B0B0F' : '#FFFFFF', hex)
      assert.ok(Math.abs(swatch.contrast - Math.max(dark, white)) <= 0.00501, `${hex}: ${swatch.contrast}`)
      assert.ok(Math.abs(swatch.contrast * 100 - Math.round(swatch.contrast * 100)) < 1e-6, 'two decimals')
    }
  },
  'parsing is unchanged': async ({ start }) => {
    const { call } = await start()
    const { body } = await call('POST', '/palette/parse', { text: 'nada,acento #2c5 vivo,#1234567' + ',#123456 x'.repeat(9) })
    assert.equal(body.swatches.length, 8)
    assert.deepEqual([body.swatches[0].hex, body.swatches[0].role], ['#2C5', 'acento  vivo'])
  },
}
