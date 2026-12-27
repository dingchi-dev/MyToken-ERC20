// Exercise the UI against the fresh local lab. No extension or test wallet required.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { erc20Abi, parseEther } from 'viem'

function chrome() {
  const paths = [
    process.env.CHROME_BIN,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  const executablePath = paths.find(p => p && existsSync(p))
  if (!executablePath) throw Error('Install Chrome or set CHROME_BIN.')
  return chromium.launch({ executablePath, headless: true, args: ['--disable-background-networking'] })
}

export async function test({ url, rpcUrl, address, client, wallet, gif }) {
  const browser = await chrome()
  const page = await browser.newPage({ viewport: { width: 1216, height: 990 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 160)) })
  const [a, b, c] = await wallet.getAddresses()
  const token = { address, abi: erc20Abi }
  const balance = addr => client.readContract({ ...token, functionName: 'balanceOf', args: [addr] })
  const limit = () => client.readContract({ ...token, functionName: 'allowance', args: [a, b] })
  const check = (selector, value) => page.waitForFunction(
    ([s, v]) => document.querySelector(s)?.textContent === v, [selector, value])
  const click = s => page.locator(s).click()
  const person = i => page.locator('.people button').nth(i).click()
  const mode = name => click('[data-mode="' + name + '"]')
  const fill = (s, val) => page.locator(s).fill(val)
  let dir, frames = 0
  async function capture() {
    if (!gif) return
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.mouse.move(0, 0)
    await page.screenshot({ path: path.join(dir, String(frames++).padStart(2, '0') + '.png'), animations: 'disabled' })
  }
  async function send(id = '#send') {
    await click(id)
    await page.waitForSelector('.feedback .mono')
    assert.equal(await page.locator('[role=alert]').count(), 0)
  }
  try {
    if (gif) {
      await mkdir('.demo', { recursive: true })
      dir = await mkdtemp(path.join('.demo', 'take-'))
    }
    await page.goto(new URL(url).origin)
    assert.equal(page.url(), url)
    await check('#balance', '1,000,000')
    await capture()
    await page.locator('.quick button').first().click()
    await fill('#amount', '1000001')
    assert(await page.locator('#send').isDisabled())
    await fill('#amount', '0.0000000000000000001')
    assert(await page.locator('#send').isDisabled())
    await fill('#amount', '25')
    await capture()
    await send()
    await check('#balance', '999,975')
    assert.equal(await balance(b), parseEther('25'))
    await capture()
    console.log('PASS transfer, balance, overspend and precision checks')

    await mode('approve')
    await fill('#to', b)
    await fill('#amount', '10')
    await check('#allowance', '0 MTK')
    await capture()
    await send()
    await check('#allowance', '10 MTK')
    assert.equal(await limit(), parseEther('10'))
    await capture()
    await person(1)
    await mode('transferFrom')
    await fill('#owner', a)
    await fill('#to', c)
    await check('#allowance', '10 MTK')
    await fill('#amount', '11')
    assert(await page.locator('#send').isDisabled())
    await fill('#amount', '4')
    await capture()
    await send()
    await check('#allowance', '6 MTK')
    assert.equal(await balance(c), parseEther('4'))
    assert.equal(await balance(a), parseEther('999971'))
    assert.equal(await limit(), parseEther('6'))
    await capture()
    await person(0)
    await mode('approve')
    await fill('#to', b)
    await check('#allowance', '6 MTK')
    await send('#revoke')
    await check('#allowance', '0 MTK')
    assert.equal(await limit(), 0n)
    await capture()
    console.log('PASS approval, allowance read, delegated spending and revocation')
    await page.locator('button.event').first().click()
    assert((await page.locator('dialog').textContent()).includes('Approval'))
    await page.keyboard.press('Escape')
    await page.locator('.history select').selectOption('transfer')
    assert.equal(await page.locator('button.event').count(), 2)
    await person(2)
    await check('#balance', '4')
    await capture()
    await click('.wallet')
    await page.waitForSelector('[role=alert]')
    await click('[role=alert] button')
    for (const lang of ['zh-CN', 'en']) {
      if (lang === 'en') await click('.lang')
      assert.equal(await page.locator('html').getAttribute('lang'), lang)
      for (const width of [320, 390, 539, 768, 801, 1024, 1366]) {
        await page.setViewportSize({ width, height: 820 })
        for (const name of ['transfer', 'approve', 'transferFrom']) {
          await mode(name)
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          assert(overflow <= 1, 'horizontal overflow ' + [lang, name, width, overflow].join(','))
        }
      }
    }
    console.log('PASS history, account switch, missing-wallet fallback and 42 responsive checks')
    // Inject only a tiny EIP-1193 test adapter. All RPC requests still hit the local Anvil node.
    await page.evaluate(({ endpoint, sender }) => {
      window.ethereum = {
        async request({ method, params }) {
          if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [sender]
          const result = await fetch(endpoint, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params: params || [] }),
          }).then(r => r.json())
          if (result.error) throw Error(result.error.message)
          return result.result
        },
      }
    }, { endpoint: rpcUrl, sender: b })
    await click('.wallet')
    await check('.wallet', 'Disconnect')
    await check('#balance', '25')
    await mode('transfer')
    await fill('#to', c)
    await fill('#amount', '1.25')
    await send()
    assert.equal(await balance(c), parseEther('5.25'))
    await click('.wallet')
    await check('.wallet', 'Connect wallet')
    await page.evaluate(() => {
      window.ethereum = { async request() { return '0x1' } }
    })
    await click('.wallet')
    await page.waitForSelector('[role=alert]')
    assert((await page.locator('[role=alert]').textContent()).includes('same Anvil instance'))
    console.log('PASS EIP-1193 adapter against Anvil and incompatible chain rejection')
    await page.goto(new URL('/?port=https://localhost/', url).href)
    await page.waitForSelector('.settings')
    assert.equal(await page.locator('#send').count(), 0)
    await fill('#contract', address)
    await fill('#port', String(new URL(rpcUrl).port))
    await click('.settings .primary')
    await check('#balance', '999,971')
    console.log('PASS manual connection and invalid port handling')
    assert.deepEqual(errors, [])
    if (gif) {
      await mkdir('docs', { recursive: true })
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '2/3', '-i', path.join(dir, '%02d.png'),
        '-vf', 'scale=972:-2:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse=dither=bayer',
        '-loop', '0', 'docs/demo.gif'], { windowsHide: true })
      console.log('Recorded', frames, 'steps to docs/demo.gif')
    }
  } catch (e) {
    console.error('Browser errors:', errors.slice(-3))
    console.error('Status:', (await page.locator('.warning, .feedback').allTextContents()).map(x => x.slice(0, 120)))
    throw e
  } finally { await browser.close() }
}
