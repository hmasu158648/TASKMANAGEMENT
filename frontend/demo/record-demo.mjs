// README に載せるデモ動画の、録画スクリプト。使い方は、docs/demo-recording.md を参照。
// Playwright(ブラウザを自動で操作する道具)で、画面(localhost:5173)を操作し、変化した画面を demo/out/ に保存する。
// GIF への変換は、make-gif.py が行う。
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const APP_URL = 'http://localhost:5173/'
const OUT_DIR = new URL('./out/', import.meta.url)
const VIEWPORT = { width: 1040, height: 700 }

// dev プロファイルのテストデータ(backend/src/main/resources/db/testdata/R__test_data.sql)のタイトル
const SAMPLE_TITLES = [
  '要件定義書のレビュー',
  'Docker 環境の手順書を作る',
  'API 仕様のたたき台を作る',
  '買い物リストを整理する',
  'Review the ER diagram',
  'タスク読み取り API の実装',
  'テストデータの投入',
  '画面プロトタイプの見直し',
  'レポートを提出する',
  'PostgreSQL を Docker で起動する',
  'Flyway の導入',
  '列テーブルの設計',
]
const DEMO_TITLE = 'デモ動画を README に載せる'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 今日から days 日後の日付(2026-12-27 の形式)。 */
function dateAfter(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('sv-SE')
}

/** 画面に、マウスの矢印と、操作の説明(字幕)を重ねる。自動操作では、矢印が画面に映らないため。 */
function installOverlay() {
  addEventListener('DOMContentLoaded', () => {
    const cursor = document.createElement('div')
    cursor.style.cssText =
      'position:fixed;left:0;top:0;z-index:9999;pointer-events:none;transform:translate(520px,400px)'
    cursor.innerHTML =
      '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2v20l5-5 4 9 4-2-4-8h7z" fill="#111" stroke="#fff" stroke-width="1.8"/></svg>'
    const caption = document.createElement('div')
    caption.id = 'demo-caption'
    caption.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;z-index:9998;pointer-events:none;height:44px;line-height:44px;' +
      'text-align:center;background:#111827;color:#fff;font-size:18px;font-weight:bold'
    // お知らせ(右下)が、字幕に隠れないようにする
    const style = document.createElement('style')
    style.textContent = 'output[aria-label="お知らせ"]{bottom:60px!important}'
    document.head.append(style)
    document.body.append(caption, cursor)
    const follow = (e) => {
      cursor.style.transform = `translate(${e.clientX}px,${e.clientY}px)`
    }
    addEventListener('pointermove', follow, true)
    // 押している間は、矢印のまわりに、丸を出す
    addEventListener('pointerdown', () => (cursor.style.filter = 'drop-shadow(0 0 5px #f59e0b)'), true)
    addEventListener('pointerup', () => (cursor.style.filter = ''), true)
  })
}

// 期限の欄の表記(年/月/日)は、ブラウザ本体の言語で決まるため、日本語を指定する
const browser = await chromium.launch({ channel: 'chromium', args: ['--lang=ja'] })
try {
  const page = await browser.newPage({ viewport: VIEWPORT, locale: 'ja-JP' })
  await page.addInitScript(installOverlay)

  // 録画専用のデータか、確かめる。違えば、何も変更せずに止まる(普段のデータを、写したり、変えたりしないため)
  const response = await page.request.get(`${APP_URL}api/tasks`)
  const titles = (await response.json()).map((task) => task.title)
  if (titles.toSorted().join('\n') !== SAMPLE_TITLES.toSorted().join('\n')) {
    throw new Error(
      'タスクが、録画専用のデータ(テストデータ 12 件)と一致しないため、中止しました。docs/demo-recording.md の手順で、録画専用のデータベースにつないでください。',
    )
  }

  await page.goto(APP_URL)
  await page.getByRole('region', { name: '未着手' }).waitFor()

  let mouse = { x: 520, y: 400 }
  /** 矢印を、人の操作のように、少しずつ動かす。 */
  async function moveTo(x, y, ms = 500) {
    const from = mouse
    const steps = Math.round(ms / 40)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const eased = t * t * (3 - 2 * t)
      await page.mouse.move(from.x + (x - from.x) * eased, from.y + (y - from.y) * eased)
      await wait(40)
    }
    mouse = { x, y }
  }
  async function center(locator) {
    const box = await locator.boundingBox()
    if (!box) throw new Error(`画面に見つかりません: ${locator}`)
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, box }
  }
  async function click(locator) {
    await locator.waitFor()
    const { x, y } = await center(locator)
    await moveTo(x, y)
    await wait(150)
    await page.mouse.down()
    await wait(80)
    await page.mouse.up()
    await wait(350)
  }
  async function type(locator, text) {
    await click(locator)
    await locator.pressSequentially(text, { delay: 60 })
    await wait(300)
  }
  /** 選択肢の一覧は、ブラウザの外側の部品で録画に映らないため、開かずに、値だけを変える。 */
  async function select(locator, label) {
    const { x, y } = await center(locator)
    await moveTo(x, y)
    await locator.selectOption({ label })
    await wait(600)
  }
  const caption = async (text) => {
    await page.evaluate((value) => {
      document.querySelector('#demo-caption').textContent = value
    }, text)
    await wait(700)
  }
  const column = (name) => page.getByRole('region', { name, exact: true })
  const card = (title) => page.getByRole('listitem').filter({ hasText: title })
  /** カードをつかんで、目標のカードの上(offset: 目標の中心からの、縦のずれ)に置く。保存されたことも、確かめる。 */
  async function drag(title, target, offset, destination) {
    const from = await center(card(title))
    const to = await center(target)
    await moveTo(from.x, from.y)
    await wait(200)
    await page.mouse.down()
    await wait(150)
    await moveTo(to.x, to.y + offset, 1000)
    await wait(500)
    const saved = page.waitForResponse((r) => r.request().method() === 'PATCH')
    await page.mouse.up()
    if (!(await saved).ok()) throw new Error('移動を保存できませんでした')
    await column(destination).getByRole('listitem').filter({ hasText: title }).waitFor()
    await wait(700)
  }

  // ここから録画。Chrome の機能で、画面が変わるたびに、画像と時刻を受け取る
  await rm(OUT_DIR, { recursive: true, force: true })
  await mkdir(OUT_DIR, { recursive: true })
  const frames = []
  const writes = []
  const cdp = await page.context().newCDPSession(page)
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(5, '0')}.png`
    frames.push({ file, time: metadata.timestamp })
    writes.push(writeFile(new URL(file, OUT_DIR), data, 'base64'))
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'png' })

  await caption('期限・優先度・進み具合を、1 つの画面で')
  await wait(1300)

  await caption('① タスクを追加')
  await click(column('未着手').getByRole('button', { name: '＋タスク追加' }))
  const addDialog = page.getByRole('dialog')
  await type(addDialog.getByLabel('タイトル'), DEMO_TITLE)
  await addDialog.getByLabel('期限').fill(dateAfter(2))
  await wait(500)
  await click(addDialog.getByRole('button', { name: '保存' }))
  await card(DEMO_TITLE).waitFor()
  await wait(900)

  await caption('② カードを開いて編集')
  await click(card(DEMO_TITLE).getByRole('button').first())
  const editDialog = page.getByRole('dialog')
  await type(editDialog.getByLabel('説明'), 'Playwright で録画する')
  await select(editDialog.getByLabel('優先度'), '高')
  await click(editDialog.getByRole('button', { name: '保存' }))
  await editDialog.waitFor({ state: 'detached' })
  await wait(900)

  await caption('③ ドラッグ&ドロップで、別の列へ移動')
  await drag(DEMO_TITLE, card('テストデータの投入'), -10, '進行中')
  await caption('④ 同じ列の中で、並び替え')
  await drag(DEMO_TITLE, card('タスク読み取り API の実装'), -10, '進行中')
  await caption('⑤ 終わったら「完了」へ')
  await drag(DEMO_TITLE, card('PostgreSQL を Docker で起動する'), -10, '完了')

  await caption('⑥ 列ごとに並び替え(優先度順・期限順)')
  const sortButton = (name) => column('未着手').getByRole('button', { name, exact: true })
  for (const name of ['優先度順', '期限順', '手動']) {
    await click(sortButton(name))
    await wait(800)
  }

  await caption('⑦ 期限切れだけを表示')
  await click(page.getByRole('button', { name: /^期限切れ/ }))
  await wait(1200)
  await click(page.getByRole('button', { name: '絞り込みを解除', exact: true }))

  await caption('⑧ 検索と、優先度の絞り込み')
  await type(page.getByLabel('タイトルで検索'), 'API')
  await wait(900)
  await select(page.getByLabel('優先度', { exact: true }), '優先度: 高')
  await wait(1000)
  await click(page.getByRole('button', { name: '絞り込みを解除', exact: true }))
  await wait(500)

  await caption('⑨ 確認してから削除')
  await click(card(DEMO_TITLE).getByRole('button', { name: 'タスクを削除' }))
  await wait(700)
  await click(page.getByRole('alertdialog').getByRole('button', { name: '削除する' }))
  await card(DEMO_TITLE).waitFor({ state: 'detached' })
  await wait(1200)
  await caption('操作は、すべて自動で保存されます')
  await wait(1500)

  const end = Date.now() / 1000
  await cdp.send('Page.stopScreencast')
  await Promise.all(writes)
  await writeFile(new URL('frames.json', OUT_DIR), JSON.stringify({ end, frames }))
  console.log(`録画しました: ${frames.length} 枚、${(end - frames[0].time).toFixed(1)} 秒`)
} finally {
  await browser.close()
}
