import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outputRoot = path.join(root, 'prints')
const adminScreens = [
  { slug: 'painel', label: 'Painel', location: 'bar' },
  { slug: 'pedidos', label: 'Pedidos', location: 'bar' },
  { slug: 'producao', label: 'Produção', location: 'bar' },
  { slug: 'estoque', label: 'Estoque', location: 'bar' },
  { slug: 'receitas', label: 'Receitas', location: 'more' },
  { slug: 'financeiro', label: 'Financeiro', location: 'more' },
  { slug: 'inteligencia', label: 'Inteligência', location: 'more' },
  { slug: 'etiquetas', label: 'Etiquetas', location: 'more' },
  { slug: 'cardapio', label: 'Cardápio', location: 'more' },
  { slug: 'clientes', label: 'Clientes', location: 'more' },
  { slug: 'kits', label: 'Montar Kits', location: 'more' },
  { slug: 'ajustes', label: 'Ajustes', location: 'more' },
  { slug: 'compras', label: 'Compras', location: 'more' },
  { slug: 'backup', label: 'Backup', location: 'more' },
]

let chromium
try {
  ;({ chromium } = await import('playwright'))
} catch (error) {
  if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
  console.error('Playwright nao esta instalado. Execute: npm install --save-dev playwright')
  console.error('Depois instale o Chromium com: npx playwright install chromium')
  process.exitCode = 1
}

if (chromium) {
  const devices = [
    { name: 'samsung-a22', width: 360, height: 800, deviceScaleFactor: 2.75 },
    { name: 'samsung-a14', width: 360, height: 803, deviceScaleFactor: 3 },
  ]

  let server
  let browser

  try {
    let baseUrl = process.env.BASE_URL
    if (!baseUrl) {
      server = await createServer({
        configFile: path.join(root, 'vite.config.js'),
        server: { host: '127.0.0.1', port: 5173, strictPort: true },
      })
      await server.listen()
      baseUrl = 'http://127.0.0.1:5173'
    }

    browser = await chromium.launch({ headless: true })

    for (const device of devices) {
      await captureDevice(browser, device, baseUrl)
    }

    console.log(`Capturas salvas em ${outputRoot}`)
  } finally {
    await browser?.close()
    await server?.close()
  }
}

async function captureDevice(browser, device, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: device.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  })

  try {
    const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.locator('.ca-shell').waitFor({ state: 'visible' })
    await saveScreenshot(page, device.name, 'configuracao', 'primeiro-acesso')

    await page.locator('#ca-nome').fill('Admin de teste')
    await page.getByRole('radio', { name: /Admin/ }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()

    const pinDialog = page.locator('.pin-bg')
    await pinDialog.waitFor({ state: 'visible' })
    await pinDialog.locator('.pin-btn--sec').click()
    await page.locator('.nav').waitFor({ state: 'visible' })

    for (const screen of adminScreens) {
      await openAdminScreen(page, screen)
      await saveScreenshot(page, device.name, 'admin', screen.slug)
    }

    await openAdminScreen(page, { label: 'Produção', location: 'bar' })
    const cozinhaButton = page.locator('button[aria-label^="Nova"]')
    await cozinhaButton.waitFor({ state: 'visible' })
    await cozinhaButton.click()
    await waitForScreen(page)
    await saveScreenshot(page, device.name, 'admin', 'cozinha')

    const vendasButton = page.locator('.hdr-btn-atalho')
    await vendasButton.waitFor({ state: 'visible' })
    await vendasButton.click()
    await page.locator('.main--bete').waitFor({ state: 'visible' })
    await saveScreenshot(page, device.name, 'consulta', 'vendas')
  } finally {
    await context.close()
  }

  await captureSeller(browser, device, baseUrl)
}

async function captureSeller(browser, device, baseUrl) {
  const context = await browser.newContext({
    viewport: { width: device.width, height: device.height },
    deviceScaleFactor: device.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  })

  try {
    const page = await context.newPage()
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.locator('.ca-shell').waitFor({ state: 'visible' })
    await page.locator('#ca-nome').fill('Vendedor de teste')
    await page.getByRole('radio', { name: /Vendedor/ }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.locator('.main--bete').waitFor({ state: 'visible' })
    await saveScreenshot(page, device.name, 'vendedor', 'caderneta')
  } finally {
    await context.close()
  }
}

async function openAdminScreen(page, screen) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.nav').waitFor({ state: 'visible' })

  const navButton = (label) => page.locator('.nav .nav-btn').filter({
    hasText: new RegExp(`^\\s*${escapeRegExp(label)}\\s*$`),
  })

  if (screen.location === 'bar') {
    const button = navButton(screen.label)
    if (!await button.isVisible().catch(() => false)) {
      throw new Error(`Tela "${screen.label}" nao encontrada na barra mobile.`)
    }
    await button.click()
  } else {
    await page.locator('button[aria-controls="nav-overflow-menu"]').click()
    const button = page.locator('.nav-overflow-item').filter({
      hasText: new RegExp(`^\\s*${escapeRegExp(screen.label)}\\s*$`),
    })
    await button.waitFor({ state: 'visible' })
    await button.click()
  }

  await waitForScreen(page)
}

async function waitForScreen(page) {
  await page.locator('.main').waitFor({ state: 'visible' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  await page.mouse.move(0, 0)
}

async function saveScreenshot(page, device, profile, name) {
  const directory = path.join(outputRoot, device, profile)
  await mkdir(directory, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  await page.mouse.move(0, 0)
  await page.screenshot({
    path: path.join(directory, `${name}.png`),
    animations: 'disabled',
  })
  console.log(`Salvo: ${path.join(device, profile, `${name}.png`)}`)
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
