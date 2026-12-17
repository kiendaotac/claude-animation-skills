# Studio Phase 5: thư viện component, kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Danh mục component của studio tăng từ 3 lên 28. Mỗi component có tham số kiểm bằng zod, mô tả viết cho LLM, ảnh golden, ngân sách thời gian vẽ, và được người dùng duyệt trên trang gallery. Việc viết thêm component bằng Claude Code hoặc Codex có quy trình và cổng kiểm tra rõ ràng.

**Kiến trúc:** Làm hạ tầng trước, component sau.
- Task 1 chốt lại hợp đồng `Env` và `defineComponent` của Phase 1, thêm helper chữ, helper tương phản và các cổng kiểm tra chạy trong Node. Các cổng này duyệt toàn bộ `catalog()`, nên component mới tự động bị kiểm.
- Task 2 dựng một harness Chrome duy nhất. Harness kiểm đối số NaN, kiểm tính tất định, đo hiệu năng, đo bề rộng chữ thật và so ảnh golden.
- Task 3 và Task 4 làm trang gallery, lệnh `studio new-component` và hướng dẫn cho model trong `AGENTS.md`/`CLAUDE.md`.
- Task 5 tới Task 10 viết component theo nhóm, mỗi task 3–5 component. Task 11 tích hợp và nghiệm thu.

**Tech Stack:** Như Phase 1: Node 22.12+, TypeScript 5, zod 4, vitest 3, esbuild, `puppeteer-core` `25.19.0` với Chrome hệ thống, ffmpeg (dùng bộ lọc `psnr` để so ảnh, không thêm thư viện so ảnh mới), Be Vietnam Pro 400/600/700.

**Spec:** `docs/superpowers/specs/2026-12-17-studio-design.md` (mục 3, 8 và dòng Phase 5 ở mục 11). Plan này dựa trên hợp đồng của `docs/superpowers/plans/2026-12-17-studio-phase1-core-render.md` (Task 4, 5, 6, 7, 8, 11) và sửa hợp đồng đó ở những chỗ ghi trong mục "Điều chỉnh hợp đồng Phase 1".

## Global Constraints

- Chạy trên host, không dùng Docker. Lệnh chuẩn: `cd studio && npm install`, `npm test` (Node), `npm run test:chrome` (cần Chrome), `npm run golden`, `npm run studio -- <lệnh>`.
- Tọa độ trong `params` luôn chuẩn hóa: `x`, `y`, `w`, `h` từ 0 tới 1 theo khung; `r` từ 0 tới 1 theo `min(w,h)` của khung (giống `planet` ở Phase 1). Kích thước nét và cỡ chữ cũng là tỉ lệ của `min(w,h)`.
- LLM không ghi giây. Quy ước thời gian trong component:
  - Chuyển động nền liên tục (tự quay, trôi, nhấp nháy, sóng chạy) dùng **tốc độ** theo giây, ví dụ `spin` độ/giây.
  - Chuyển động mang nghĩa (cột mọc lên, đường tự vẽ, số đếm, sao chổi đi hết đường) dùng **tỉ lệ đời layer** qua tham số `grow` từ 0 tới 1. Tiến độ = `out(min(1, env.life / grow))`. `grow = 0` nghĩa là hiện đủ ngay.
- Trong mã vẽ cấm `Math.random`, `Date`, `performance.now`, `requestAnimationFrame`. Ngẫu nhiên chỉ dùng `rnd(seed)` của `draw.ts`, và **hàm sinh phải được tạo mới bên trong `draw`** mỗi lần gọi. Mảng tính sẵn ở cấp module chỉ được phép nếu sinh một lần từ seed hằng và không bao giờ bị sửa (giống `rubble` trong `end.js`). Cache canvas phụ (map, sphere) được phép nếu khóa theo đầu vào.
- Chữ trên hình: font lấy từ `env.font` (Be Vietnam Pro), độ đậm chỉ 400/600/700, màu chữ chỉ lấy từ `env.theme`. Mọi chữ đi qua `fitText`/`pill` của Task 1, để `bounds` và `draw` dùng chung một phép tính bố cục.
- Không đọc nguyên `skills/kutzergast/assets/studio/coastlines.js` vào ngữ cảnh model (243 KB, `engine.md` cũng dặn vậy). Chỉ chuyển nó bằng script ở Task 5.
- Code port từ kutzergast (MIT, của người dùng) giữ nguyên comment gốc, thêm dòng `// ported from skills/kutzergast/assets/studio/<file>:<hàm>`. Ý tưởng lấy từ template của repo gốc (MIT, khác engine: three.js, GSAP, SVG) ghi `// ý tưởng từ skills/<skill>/template.html (MIT, claude-animation-skills)`. Không chép code three.js.
- `description` của component tối đa 240 ký tự, có cụm "Dùng khi", viết tiếng Việt cho LLM đọc.
- Không commit `studio.config.json`, `projects/`, `out/`. Ảnh golden **được** commit, nhưng chỉ sau khi người dùng duyệt trên gallery. Commit chỉ khi người dùng cho phép rõ ràng, message dạng `feat(studio): ...`, không có dòng attribution.

## Điều chỉnh hợp đồng Phase 1

Phase 1 để ngỏ hoặc mâu thuẫn ở các điểm sau. Plan này chốt như dưới đây và sửa code Phase 1 trong Task 1 và Task 2.

1. **Nghĩa của `env.t`.** Phase 1 khai báo `Env = { t, enter, exit, ... }` nhưng không nói `t` là giờ của phim, của shot hay của layer. Chốt: `env.t` là giây tính từ đầu shot. Thêm `env.local` (giây tính từ `enterAt` của layer, hoặc từ đầu shot nếu layer không có `enter`), `env.life` (0..1 trên khoảng `[enterAt ?? start, exitAt ?? end]` của layer) và `env.seed` (số nguyên ổn định theo `shot.id` và chỉ số layer).
2. **`env.enter`/`env.exit` không được áp lại.** `drawFrame` đã áp alpha, scale và dịch chuyển của hiệu ứng vào/ra (0.45 s). Component chỉ đọc hai giá trị này cho hiệu ứng nội tại, ví dụ kéo dài đường dẫn của `callout`. Component tự nhân alpha theo `enter` thì hiệu ứng pop bị áp hai lần.
3. **`bounds` không nhận `t`,** trong khi nhiều component đổi kích thước theo thời gian. Chốt: `bounds` trả **bao lớn nhất trong suốt đời layer**. Ví dụ `number-counter` lấy chuỗi rộng nhất giữa `from` và `to`, `globe` đang quay lấy dải ngang toàn quả cầu ở vĩ độ của marker.
4. **Độ đậm chữ.** `main.js` dùng `text()` mặc định 900 và `badge` dùng 800, font Avenir Next. Phase 1 chỉ nhúng Be Vietnam Pro 400/600/700. Bản port đổi qua `fontWeight(w)` và luôn dùng `env.font`.
5. **Ước lượng bề rộng chữ `0.56 · fontSize · số ký tự` (Phase 1, Task 5) chưa được kiểm.** Chữ in hoa và chữ đậm 700 rộng hơn hệ số này. Task 1 thay bằng `estimateTextWidth` có hệ số riêng cho chữ hoa và chữ số. Task 2 đo bằng `measureText` trong Chrome để chứng minh ước lượng luôn lớn hơn hoặc bằng bề rộng thật.
6. **Theme thiếu màu cho chữ trên nền pill.** Màu `lime`/`cream` của kutzergast gần như không đọc được trên nền sáng của theme `paper`. `Theme` thêm `pill`, `onPill`, `muted`, `danger`.
7. **Runtime không vẽ được một component đơn lẻ.** `window.studio` của Phase 1 chỉ có `drawFrame`, `ensureFonts`, `frameSize`. Thêm `drawComponent` để gallery và harness dùng.
8. **`launchChrome` không có cờ tất định.** Ảnh golden sẽ lệch giữa hai máy Mac (người dùng đổi máy buổi tối) nếu Chrome dùng GPU và hinting khác nhau. Thêm tùy chọn `deterministic`.
9. **QA không biết hiệu năng.** Thêm cảnh báo `heavy-shot` khi tổng ngân sách vẽ của các layer trong một shot vượt 24 ms.

## Review Focus

1. **Chữ tiếng Việt dài tràn khỏi pill hoặc khung.** Ví dụ nhãn 40 ký tự in hoa có dấu chồng ("ĐƯỜNG KÍNH TRÁI ĐẤT 12.742 KM") ở khung 9:16. Kỳ vọng: chữ co tối đa còn 75%, rồi xuống tối đa 2 dòng, rồi cắt bằng "…". `bounds` khớp đúng thứ được vẽ, nên QA bắt được trường hợp còn tràn. (Task 1 `fitText`, Task 2 `text-metrics`, case `strict` ở từng component)
2. **Tham số biên làm canvas nhận NaN và im lặng không vẽ gì.** Ví dụ `r = 0`, mảng điểm rỗng, cột toàn số 0, chuỗi dữ liệu phẳng, `from` trùng `to`, `pointAt` trùng vai nhân vật (công thức khuỷu tay của `arm()` chia cho khoảng cách 0). Kỳ vọng: không ném lỗi, không có đối số không hữu hạn, khung vẫn vẽ phần còn lại. (Task 1 `cases`, Task 2 proxy kiểm đối số)
3. **Màu chữ tương phản kém trên theme `paper`.** Kỳ vọng: mọi cặp chữ và nền của cả hai theme đạt tỉ lệ ≥ 4.5, accent dùng cho chữ lớn đạt ≥ 3. Không component nào ghi mã màu hex trong lệnh vẽ chữ. (Task 1 `theme contrast`, `lint`)
4. **Component nặng làm tụt fps của player.** `ball()` lặp qua n² điểm ảnh mỗi frame, coastlines có hàng nghìn đa giác. Kỳ vọng: mỗi component có `budgetMs` và test đo trung vị. QA cảnh báo shot có tổng ngân sách vượt 24 ms. (Task 2 `perf`, `qa heavy-shot`)
5. **Bản xem trước khác bản render.** Nguyên nhân thường gặp: `Math.random`, `Date`, hoặc hàm `rnd` tạo một lần ở cấp module rồi bị tiêu dần qua các frame, khiến hình phụ thuộc thứ tự tua. Kỳ vọng: vẽ ở cùng `t` thì cùng hash, bất kể trước đó đã vẽ những frame nào. (Task 1 `lint`, Task 2 `determinism`)

---

## Cấu trúc file

```
AGENTS.md, CLAUDE.md                               Modify: mục "Viết component mới" + checklist thẩm mỹ (Task 4)
studio/package.json                                Modify: script test:chrome, golden
studio/vitest.chrome.config.ts                     include **/*.chrome.test.ts, 1 fork, timeout 180 s
studio/packages/components/
  src/define.ts, theme.ts, draw.ts, index.ts       Modify (Task 1)
  src/text.ts, contrast.ts                         Create (Task 1)
  src/sphere.ts, geo.ts, rig.ts                    Create (Task 5, 6, 9)
  src/data/coastlines.ts                           sinh từ coastlines.js (Task 5)
  src/<tên-component>.ts                           mỗi component một file, phẳng
  scripts/port-coastlines.ts, scripts/golden.ts
  test/contract.test.ts, lint.test.ts, text.test.ts, theme.test.ts, <nhóm>.test.ts
  test-chrome/harness.ts, finite.chrome.test.ts, determinism.chrome.test.ts,
    text-metrics.chrome.test.ts, perf.chrome.test.ts, golden.chrome.test.ts
  golden/meta.json, golden/<tên>/<aspect>@<t>.png
studio/packages/runtime/src/frame.ts, entry.ts      Modify (Task 1)
studio/packages/renderer/src/chrome.ts              Modify (Task 2)
studio/packages/core/src/qa.ts                      Modify (Task 2)
studio/packages/preview/src/gallery.ts, gallery.html, gallery-client.ts   (Task 3)
studio/packages/cli/src/main.ts                     Modify (Task 3, 4)
studio/packages/cli/src/new-component.ts, templates/component.ts.tpl      (Task 4)
studio/examples/vi-gallery.timeline.json            (Task 11)
```

---

### Task 1: Chốt hợp đồng component, helper chữ và cổng kiểm tra trong Node

**Files:**
- Modify: `studio/packages/components/src/define.ts`, `theme.ts`, `draw.ts`, `index.ts`
- Modify: `studio/packages/runtime/src/frame.ts`, `entry.ts`
- Create: `studio/packages/components/src/text.ts`, `contrast.ts`
- Test: `studio/packages/components/test/contract.test.ts`, `lint.test.ts`, `text.test.ts`, `theme.test.ts`, `studio/packages/runtime/test/clock.test.ts`

**Interfaces:**
- Consumes: `Aspect`, `Box`, `frameSize`, `safeArea`, `qa` (Phase 1 Task 4), `registry`, `catalog`, `themes` (Phase 1 Task 5), `drawFrame` (Phase 1 Task 6).
- Produces:
  - `type Env = { w: number; h: number; aspect: Aspect; t: number; local: number; life: number; enter: number; exit: number; seed: number; theme: Theme; font: string }`. Nghĩa từng trường theo mục "Điều chỉnh hợp đồng Phase 1", điểm 1 và 2.
  - `type Group = 'base' | 'space' | 'earth' | 'diagram' | 'data' | 'character' | 'text'`
  - `defineComponent<P>(c: { name; group: Group; description; params: z.ZodType<P>; example: P; cases?: { name: string; params: P; strict?: boolean }[]; golden?: { times: number[] }; budgetMs?: number; draw(ctx, p, env: Env): void; bounds(p, env: Pick<Env,'w'|'h'|'aspect'>): Box[] })`. Mặc định `golden.times = [0.2, 1.0, 3.0]`, `budgetMs = 4`. Case có `strict: true` phải qua QA giống `example`; case thường chỉ cần không lỗi.
  - `catalog()` trả thêm `group`, `cases`, `budgetMs`.
  - `layerClock(t: number, shot: { start: number; end: number }, layer: { enterAt: number | null; exitAt: number | null }): { t: number; local: number; life: number }` trong `runtime/src/frame.ts`. Đầu vào `t` là giây của phim, đầu ra `t` là giây của shot. `drawFrame` dùng hàm này để dựng `Env`.
  - `seedOf(shotId: string, layerIndex: number): number`: FNV-1a 32 bit của chuỗi `${shotId}#${layerIndex}`.
  - `drawComponent(ctx, name: string, params: unknown, env: Env, opts?: { strict?: boolean }): void`, gán thêm vào `window.studio`. Hàm parse `params` bằng zod trước khi vẽ. `strict` được Task 2 dùng.
  - `text.ts`:
    - `fontWeight(w: number): 400 | 600 | 700`: từ 650 trở lên ra 700, từ 500 tới dưới 650 ra 600, còn lại ra 400.
    - `estimateTextWidth(str: string, size: number, weight: 400 | 600 | 700): number`: đếm theo `Array.from(str.normalize('NFC'))`. Hệ số khởi điểm: chữ thường 0.56, chữ hoa và chữ số 0.70, khoảng trắng 0.28, nhân thêm 1.04 nếu weight là 700. Task 2 hiệu chỉnh lại theo số đo.
    - `fitText(str: string, size: number, maxW: number, opts?: { minScale?: number; maxLines?: number; lineHeight?: number; weight?: 400|600|700 }): { lines: string[]; size: number; w: number; h: number; clipped: boolean }`. Mặc định `minScale = 0.75`, `maxLines = 2`, `lineHeight = 1.32` (chừa chỗ cho dấu chồng như "Ấ", "Ở"). Thứ tự xử lý: co chữ, rồi xuống dòng ở khoảng trắng, rồi cắt dòng cuối kèm "…".
    - `pill(ctx, x: number, y: number, str: string, o: { size: number; maxW: number; theme: Theme; tone: 'accent' | 'ink'; font: string; u?: number }): void` là bản port `badge()` của `main.js`.
    - `pillBox(x: number, y: number, str: string, o: { size: number; maxW: number }): Box` (kind `text`) dùng chung `fitText` với `pill`.
  - `contrast.ts`: `luminance(hex: string): number`, `contrast(a: string, b: string): number` (công thức WCAG 2), `readableOn(bg: string, theme: Theme): string`.
  - `Theme` thêm `pill: string; onPill: string; muted: string; danger: string`. Với `nebula`: `pill: '#0b082ee8'` (lấy từ `badge`), `onPill: '#dcfc5d'`. Với `paper`: `pill` sáng, `onPill` mực tối. Giá trị cụ thể chọn sao cho qua test `theme contrast`.

- [ ] **Step 1:** Viết test:
  - `layerClock maps film time to shot, local and life`: shot `{start:2,end:6}`, layer `{enterAt:3, exitAt:null}`, `t = 5` cho `{t:3, local:2, life:2/3}`. Layer `{enterAt:null, exitAt:5}` ở `t = 4.5` cho `life = 2.5/3`.
  - `seedOf is stable and differs by layer`: `seedOf('mo-dau',2)` gọi hai lần bằng nhau, khác `seedOf('mo-dau',3)`.
  - `fontWeight maps 900 and 800 to 700, 500 to 600`
  - `estimateTextWidth counts NFC graphemes`: chuỗi `"Ữ"` dạng NFD và NFC cho cùng kết quả. `"ĐƯỜNG"` rộng hơn `"đường"`.
  - `fitText`: chuỗi ngắn giữ nguyên `size` và 1 dòng. Chuỗi vượt `maxW` 20% co lại, `size ≥ 0.75·size gốc`, vẫn 1 dòng. Chuỗi vượt 3 lần xuống 2 dòng, cắt ở khoảng trắng. Chuỗi vượt 6 lần cho `clipped: true` và dòng cuối kết thúc bằng `"…"`. Chuỗi rỗng cho `{lines: [], w: 0, h: 0}`.
  - `pillBox width equals fitText width plus padding 1.36·size`
  - `contrast('#000000','#ffffff') ≈ 21` (sai số 0.01)
  - `theme contrast`: với cả hai theme, `contrast(ink, bg[0]) ≥ 4.5`, `contrast(ink, bg[1]) ≥ 4.5`, `contrast(onPill, pill) ≥ 4.5`, `contrast(accent[i], bg[0]) ≥ 3`.
  - `contract: every component` (lặp qua `catalog()`):
    - `description` dài từ 20 tới 240 ký tự, chứa "Dùng khi", đã ở dạng NFC.
    - `example` và mọi `cases` parse được.
    - Ở 3 aspect, mọi số trong `bounds` đều hữu hạn và `w, h ≥ 0`.
    - `qa` không sinh warning với `example` và với các case `strict`.
  - `lint: no wall clock or Math.random in components`: quét `components/src/**/*.ts`, regex `/Math\.random|Date\.now|new Date|performance\.now|requestAnimationFrame/`. Lỗi in `file:line`.
  - `lint: no hex color literal in text calls`: regex `/\b(text|pill|fillText)\([^)]*['"]#[0-9a-fA-F]{3,8}/`.
  - `importing components does not touch document`: import `index.ts` trong Node mà không có `document`, `catalog()` vẫn chạy.
- [ ] **Step 2:** Chạy `cd studio && npx vitest run packages/components packages/runtime`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Sửa `background`, `planet`, `label` của Phase 1 cho khớp hợp đồng mới: thêm `group`, `cases`, đưa chữ qua `pill`/`pillBox`. `label` có case `strict` gồm 40 ký tự in hoa có dấu ở 9:16. Mọi canvas phụ của `draw.ts` (ví dụ `dust` của `grain`) phải tạo lười ở lần vẽ đầu, không tạo lúc import.
- [ ] **Step 4:** Chạy lại cùng lệnh, rồi chạy `npm test`. Expected: PASS, test của Phase 1 vẫn PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): component contract v2, text fitting, node gates`

### Task 2: Harness Chrome: đối số hữu hạn, tính tất định, đo chữ, hiệu năng, golden

**Files:**
- Modify: `studio/packages/renderer/src/chrome.ts`, `studio/packages/core/src/qa.ts`, `studio/package.json`
- Create: `studio/vitest.chrome.config.ts`, `studio/packages/components/test-chrome/harness.ts`, `studio/packages/components/scripts/golden.ts`, `studio/packages/components/golden/meta.json`
- Test: `studio/packages/components/test-chrome/{finite,determinism,text-metrics,perf,golden}.chrome.test.ts`, `studio/packages/core/test/qa.test.ts` (thêm case)

**Interfaces:**
- Consumes: `drawComponent`, `catalog` (Task 1), `launchChrome` (Phase 1 Task 8), `dist/runtime.js`.
- Produces:
  - `launchChrome(opts?: { deterministic?: boolean }): Promise<Browser>`. Khi `deterministic` bật, thêm các cờ `--force-color-profile=srgb`, `--disable-gpu`, `--font-render-hinting=none`, `--disable-lcd-text` và ép `deviceScaleFactor: 1`.
  - `openHarness(): Promise<Harness>` với:
    - `Harness.draw(req: { name: string; params: unknown; aspect: Aspect; theme: 'nebula' | 'paper'; t: number; width?: number; strict?: boolean; fresh?: boolean }): Promise<{ png: Buffer; hash: string; error: string | null }>`
    - `Harness.time(req, frames: number): Promise<number[]>` trả ms mỗi frame, đo bằng `performance.now` của trang harness (được phép vì không nằm trong mã component).
    - `Harness.measure(str: string, size: number, weight: number): Promise<number>`
    - `Harness.close()`
    - Env của harness: shot từ 0 tới 4 s, `enterAt = 0`, nên `local = t`, `life = t/4`, `enter = min(1, t/0.45)`, `exit = 0`, `seed = seedOf('gallery', 0)`. Gallery (Task 3) dùng đúng env này.
  - Chế độ `strict` của `drawComponent`: bọc `ctx` bằng `Proxy`. Method bị gọi với đối số số `NaN`/`±Infinity`, hoặc thuộc tính số bị gán giá trị không hữu hạn, thì ném lỗi `NonFinite: <method>(<args>)`. Method của target phải `bind` lại vào ctx thật.
  - `qa(resolved, boundsOf, budgetOf?: (layer: Layer) => number)`: tổng `budgetOf` của các layer trong một shot vượt 24 thì sinh `Warning` code `'heavy-shot'`, có `shot`. Union `Warning.code` thêm `'heavy-shot'`.
  - Lệnh `npm run golden -- [--update] [--only a,b]` chạy `scripts/golden.ts`. Mỗi component vẽ `example` ở mọi `golden.times` tại 16:9 rộng 640 px, cộng thêm 9:16 rộng 360 px ở thời điểm cuối, theme `nebula`. Ảnh lưu ở `golden/<tên>/<aspect>@<t>.png`. `meta.json` ghi `{ chromeMajor, flags, updatedAt }`.
  - So ảnh: `ffmpeg -i a.png -i b.png -lavfi psnr -f null -`, đọc giá trị `average:` (ảnh giống hệt cho `inf`). Ngưỡng ≥ 38 dB. Nếu `chromeMajor` khác `meta.json` thì hạ ngưỡng còn 30 dB và in `stale golden: chạy npm run golden -- --update`. Ảnh lệch được ghi vào `studio/out/golden-diff/<tên>-<aspect>@<t>.png` bằng `blend=all_mode=difference`.

- [ ] **Step 1:** Viết test:
  - `strict proxy rejects ctx.arc(NaN, 0, 1, 0, 1)` với thông điệp bắt đầu bằng `NonFinite: arc`.
  - `finite: example and cases draw without non-finite args`: mỗi component × mỗi case × 3 aspect × `t ∈ {0, 0.2, 1, 3.9}`, chế độ strict, `error === null`. Lỗi phải nêu tên component và tên case.
  - `determinism: same t gives same hash fresh or after sequence`: với mỗi component, hash khi vẽ `t = 3.2` trên trang mới bằng hash khi vẽ lần lượt `0, 0.5, 1.7, 3.2` rồi vẽ thêm một component khác ở giữa.
  - `determinism: two pages agree`: hai trang `deterministic` cho cùng hash.
  - `text-metrics: estimate never under measured width`: corpus gồm `"ĐƯỜNG KÍNH TRÁI ĐẤT 12.742 KM"`, `"Người truyền lửa"`, `"Ánh sáng mất 8 phút 20 giây"`, `"NGHÌN TỈ TẤN"`, `"Quỹ đạo Mặt Trăng"`, `"WMWMWMWM"`, với weight 600 và 700, cỡ 48. Kỳ vọng `measure ≤ estimateTextWidth`, và không vượt quá `1.25·measure` (ước lượng không được quá rộng).
  - `perf: median draw ms under budget`: vẽ ở 1920x1080, 3 frame khởi động, đo 21 frame, trung vị ≤ `budgetMs`. Bỏ qua khi `STUDIO_PERF=0`. In bảng tên component, trung vị và ngân sách.
  - `golden: matches stored images`: thiếu golden thì FAIL kèm hướng dẫn chạy `--update`.
  - `golden threshold catches a moved planet`: so `planet` ở example với bản có `x + 0.02`, PSNR < 38.
  - `qa warns heavy-shot when budgets exceed 24 ms` (Node).
- [ ] **Step 2:** Chạy `npm run test:chrome` và `npx vitest run packages/core`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Nếu test `text-metrics` cho thấy hệ số ở Task 1 thấp hơn số đo, sửa hệ số trong `text.ts` rồi chạy lại cả test Node lẫn test Chrome. Ghi hệ số cuối cùng vào `docs/superpowers/specs/spike-notes.md`.
- [ ] **Step 4:** Chạy `npm run golden -- --update` cho 3 component của Phase 1, sau đó `npm run test:chrome`. Expected: PASS. Ghi bảng hiệu năng vào `spike-notes.md`.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): chrome harness, golden images, perf budget`

### Task 3: Trang gallery

**Files:**
- Create: `studio/packages/preview/src/gallery.ts`, `gallery.html`, `gallery-client.ts`
- Modify: `studio/packages/cli/src/main.ts`, `studio/packages/runtime/build.ts` (thêm cờ `--watch`)
- Test: `studio/packages/preview/test/gallery.int.test.ts`

**Interfaces:**
- Consumes: `catalog`, `drawComponent`, `layerClock`, `qa`, `frameSize`, `safeArea`, `launchChrome`.
- Produces:
  - `startGallery(opts?: { port?: number; watch?: boolean; runtimePath?: string }): Promise<{ url: string; close(): Promise<void> }>`. Chỉ nghe `127.0.0.1`, chỉ dùng `node:http` và `fs.watch` (watch thư mục cha, giống Phase 1 Task 7).
  - Route: `GET /gallery` trả trang, `GET /catalog.json` trả `catalog()`, `GET /runtime.js`, `GET /events` (SSE gửi `reload` khi `runtime.js` đổi, debounce 150 ms).
  - Trang gallery:
    - Thẻ component xếp theo `group`. Mỗi thẻ có canvas 480 px phát lặp từ 0 tới 4 s, dùng env của harness Task 2.
    - Thanh tua riêng cho từng thẻ, chọn case, chọn theme (`nebula`/`paper`), chọn aspect, bật tắt hộp bao. Hộp bị QA báo lỗi được viền đỏ.
    - Hiện `description`, JSON `params`, `budgetMs` và số ms/frame đo được.
    - Bấm vào thẻ để xem cỡ thật.
    - Component ném lỗi thì thẻ đó hiện lỗi, các thẻ khác vẫn chạy.
  - CLI: `studio gallery [--port N] [--watch]`. Khi có `--watch`, chạy build runtime ở chế độ watch, nên model sửa component xong thì gallery tự tải lại.

- [ ] **Step 1:** Viết test tích hợp:
  - `gallery lists every catalog component`: số thẻ bằng `catalog().length`.
  - `catalog.json includes group, cases and budgetMs`
  - `reloads when runtime.js changes`: ghi đè `runtimePath` tạm, trang nhận `reload` trong vòng 2 s.
  - `a throwing component shows its error and others still render`: `runtimePath` trỏ tới bundle test có thêm một component ném lỗi.
  - `listens on 127.0.0.1 only`
- [ ] **Step 2:** Chạy `npx vitest run packages/preview/test/gallery.int.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Giao diện tái dùng kiểu dáng của player Phase 1.
- [ ] **Step 4:** Chạy lại, kỳ vọng PASS. Mở `npm run studio -- gallery` và kiểm tra bằng mắt cả hai theme.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): component gallery`

### Task 4: `studio new-component` và quy trình viết component bằng Claude Code hoặc Codex

**Files:**
- Create: `studio/packages/cli/src/new-component.ts`, `studio/packages/cli/templates/component.ts.tpl`
- Modify: `studio/packages/cli/src/main.ts`, `studio/packages/components/src/index.ts` (thêm hai dòng đánh dấu), `AGENTS.md`, `CLAUDE.md`
- Test: `studio/packages/cli/test/new-component.test.ts`, `studio/test/agents-doc.test.ts`

**Interfaces:**
- Consumes: `Group`, `defineComponent` (Task 1).
- Produces:
  - `newComponent(name: string, opts: { group: Group; root?: string }): Promise<{ files: string[] }>`.
    - Tên phải khớp `/^[a-z][a-z0-9-]{1,30}$/`. Từ chối tên đã có trong registry hoặc đã có file, và các tên dành riêng `index, draw, define, theme, registry, text, contrast, geo`.
    - Tạo `src/<name>.ts` từ template: params gồm `x`, `y`, `scale`; `example` nằm trong vùng an toàn; một case `min`; `draw` vẽ chấm tròn bằng màu theme; `bounds` khớp với chấm.
    - Chèn import và đăng ký vào `index.ts` ngay sau hai dòng đánh dấu `// @new-component:import` và `// @new-component:register`.
    - Tạo `test/<name>.test.ts` có sẵn khung `describe('<name>')`.
  - CLI: `studio new-component <name> --group <g>`.
  - Mục "Viết component mới" trong `AGENTS.md` và `CLAUDE.md` (hai file giống hệt nhau), gồm:
    - **Quy trình 8 bước:**
      1. Chạy `studio new-component`.
      2. Đọc đúng một hoặc hai hàm nguồn của kutzergast được ghi trong plan. Không đọc `coastlines.js`.
      3. Viết params zod, `description` có "Dùng khi", `example` và `cases` (gồm case biên và một case `strict` có chữ tiếng Việt dài nhất).
      4. Chạy `npm test`.
      5. Chạy `npm run test:chrome`.
      6. Chạy `npm run golden -- --update --only <tên>`.
      7. Mở `studio gallery --watch` và tự rà theo checklist.
      8. Dừng lại để người dùng duyệt gallery. Model không tự commit golden và không sửa golden của component đã được duyệt, trừ khi người dùng yêu cầu.
    - **Quy ước:** nhắc lại các mục trong Global Constraints về tọa độ, thời gian, ngẫu nhiên, chữ và `bounds` là bao lớn nhất.
    - **Checklist thẩm mỹ** rút từ `skills/kutzergast/references/direction.md`:
      - Silhouette đọc được ở thumbnail 9:16 rộng 360 px.
      - Để một vùng ít chi tiết quanh chủ thể và chữ.
      - Tách lớp nền, chủ thể và tiền cảnh. Vật gần chuyển động nhanh hơn vật xa.
      - Khối gồm màu nền rộng, bóng cạnh cứng, viền sáng (rim) ở phía đối diện và chi tiết gom cụm. Chi tiết nhỏ vẽ sau cùng.
      - Hướng sáng thống nhất từ trên bên trái, giống vector sáng của `ball()`.
      - Có bóng tiếp xúc khi vật chạm mặt.
      - Hành động nóng thì làm lạnh vùng tối xung quanh. Với băng và nước thì đảo lại.
      - Diễn xuất: mắt dẫn trước, đầu theo sau, rồi tới vai. Chớp mắt ngắn. Vật nặng khởi động chậm.
      - Nhịp: chuẩn bị, một thay đổi lớn, rồi hệ quả nhìn thấy được. Con số đứng yên đủ lâu để người xem đọc.

- [ ] **Step 1:** Viết test:
  - `creates component, test and registers it`: dùng `root` là thư mục tạm có bản sao `index.ts` mang hai dòng đánh dấu. Kiểm tra file tồn tại và `index.ts` có dòng import.
  - `generated component passes the contract`: import file vừa tạo, chạy cùng các kiểm tra `contract` của Task 1.
  - `rejects 'Planet', 'a', existing 'planet' and reserved 'draw'`
  - `AGENTS.md and CLAUDE.md are identical`
  - `AGENTS.md documents new-component, test:chrome, golden and gallery`
- [ ] **Step 2:** Chạy `npx vitest run packages/cli/test/new-component.test.ts test/agents-doc.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt và viết mục tài liệu.
- [ ] **Step 4:** Chạy lại, kỳ vọng PASS. Diễn tập trên cây thật: `studio new-component demo-dot --group base`, chạy `npm test` và `npm run test:chrome`, kỳ vọng PASS. Sau đó xóa `demo-dot` cùng hai dòng đăng ký.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): new-component scaffold and agent guide`

---

Mỗi task component từ Task 5 tới Task 10 dùng chung các bước sau. Phần riêng của từng task chỉ gồm danh sách component, nguồn port và test đặc thù.

- **Step 1:** Viết test đặc thù trong `test/<nhóm>.test.ts`.
- **Step 2:** Chạy `npx vitest run packages/components`. Expected: FAIL.
- **Step 3:** Cài đặt từng component theo bảng tham số, kèm `cases` và `budgetMs`.
- **Step 4:** Chạy `npm test`, rồi `npm run test:chrome`. Expected: PASS (các cổng chung tự kiểm component mới).
- **Step 5:** Chạy `npm run golden -- --update --only <danh sách>`, rồi `npm run golden`. Expected: PASS.
- **Step 6:** Người dùng duyệt các component trên `studio gallery` theo checklist thẩm mỹ. Sửa theo nhận xét, rồi cập nhật golden.
- **Step 7:** Commit (khi được phép): `feat(studio): <nhóm> components`

Mọi bảng tham số dưới đây hiểu là có `x, y` từ 0 tới 1 nếu không ghi khác. Tham số có dấu `?` là tùy chọn. `label` luôn đi qua `pill`.

### Task 5: Nhóm vũ trụ (`planet` nâng cấp, `star`, `orbit`, `asteroid`, `black-hole`, `comet`)

**Files:**
- Modify: `studio/packages/components/src/planet.ts`
- Create: `studio/packages/components/scripts/port-coastlines.ts`, `src/data/coastlines.ts`, `src/sphere.ts`, `src/star.ts`, `orbit.ts`, `asteroid.ts`, `black-hole.ts`, `comet.ts`
- Test: `studio/packages/components/test/space.test.ts`

**Interfaces:**
- Consumes: `draw.ts` của Phase 1 (`glow`, `shine`, `arc`, `ring`, `poly`, `rnd`, `S`, `out`, `layer`, `into`), `pill`/`pillBox`.
- Produces:
  - `scripts/port-coastlines.ts`: đọc `skills/kutzergast/assets/studio/coastlines.js` dưới dạng văn bản, cắt mảng sau `const COASTS=`, ghi ra `src/data/coastlines.ts` dạng `export const COASTS: number[][]`, kèm dòng ghi nguồn Natural Earth 1:50m (public domain). File sinh ra không sửa tay. Làm ở task này vì `paintMap(0)` cần dữ liệu bờ biển.
  - `sphere.ts`: `paintMap(type: 0 | 1 | 2): Uint8ClampedArray` và `ball(ctx, type: 0 | 1 | 2, x, y, r, rot, tilt, quality?)`, port từ `main.js:paintMap` và `main.js:ball`. Map vẽ lười ở lần gọi đầu. Cache sphere giữ tối đa 8 khóa như bản gốc. `asteroid(ctx, …)` và `singularity(ctx, …)` port từ `main.js` cũng đặt trong file này để Task 6 và Task 7 dùng lại.

| Component | Tham số | Port từ |
|---|---|---|
| `planet` | Giữ nguyên tham số Phase 1 `{x, y, r, color, label?, bands?}`. Thêm `surface: 'flat'\|'earth'\|'rocky'\|'gas' = 'flat'`, `spin: -60..60 độ/giây = 6`, `tilt: -0.6..0.6 = -0.18`, `ring: boolean = false`, `rim: boolean = true`, `atmosphere?: hex`. `budgetMs`: 4 nếu `flat`, 12 nếu loại khác | `main.js:ball` (loại 0, 1, 2), `main.js:paintMap`, `main.js:glow`. Viền sáng lấy từ `world.js:mercury` (`arc` cream từ π·0.91 tới π·1.83). Vòng khí quyển lấy từ `world.js:earth`. Vành chia nửa sau và nửa trước theo `room.js:roomBack` |
| `star` | `{x, y, r: 0..0.5, temp: 'red'\|'yellow'\|'white'\|'blue' = 'yellow', corona: 0..1 = 0.6, rays: 0..240 = 196, label?}` | `eclipse.js:eclipseShot` (vòng lặp tia corona, thân `radial`, các cung bề mặt, `ring` viền), `main.js:shine` |
| `orbit` | `{cx, cy, rx: 0..0.5, pitch: 0..1.2 = 0.45, roll: -0.6..0.6 = -0.2, speed: -1..1 vòng/giây = 0.12, body?: {r: 0..0.1, color, label?}, rubble: 0..400 = 0, half: 'both'\|'back'\|'front' = 'both', trail: boolean = true}`. `budgetMs = 6` | `end.js:orbit`: vòng elip nén theo `sin(pitch)`, cung sáng chạy, `rubble` với tốc độ `(544/r)^1.5`, phối cảnh `k = 2560/(2560−z)`, sắp xếp theo độ sâu |
| `asteroid` | `{x, y, r: 0..0.2, count: 1..60 = 1, spread: 0..0.5 = 0, palette: 0..3 = 0, seed: int = 1, spin: -2..2 rad/giây = 0.3, drift?: {dx, dy: -0.5..0.5}}`. `drift` tính theo `life` | `main.js:asteroid`. Vòng đá lấy từ `world.js:mercury` |
| `black-hole` | `{x, y, r: 0..0.3, angle: -0.6..0.6 = -0.27, power: 0..1.5 = 1, wobble: 0..0.2 = 0.1, label?}` | `main.js:singularity` |
| `comet` | `{from: {x,y}, to: {x,y}, bend: -0.5..0.5 = 0.15, r: 0..0.06 = 0.02, tail: 0..0.6 = 0.25, color: hex = '#9ff3ff', sun?: {x,y}, grow: 0..1 = 0.8}` | Đuôi lấy từ `world.js:heatTrail` (đa giác ngọn lửa, `glow`). Đường đi là bậc hai |

  - Hàm thuần được export để test:
    - `orbitPoint(p, a: number): { x: number; y: number; z: number }` với `z = rx·sin(a)·cos(pitch)`.
    - `tailAngle(pos, vel, sun?): number`. Có `sun` thì đuôi hướng ra xa Mặt Trời (đúng vật lý). Không có thì đuôi ngược hướng chuyển động.
  - Muốn vật bay ra sau hành tinh, LLM dùng hai layer `orbit`: `half: 'back'` với depth thấp hơn hành tinh và `half: 'front'` với depth cao hơn. Quy ước này phải nằm trong `description` của `orbit`.
  - `bounds`:
    - `planet` có `ring` rộng `1.6r` theo trục x.
    - `star` có bán kính `r·(1 + 1.1·corona)`.
    - `black-hole` rộng `2·2.7r`, cao `2·1.2r`.
    - `comet` là hộp bao của cả đường đi cộng thêm `tail`.

- [ ] **Step 1:** Test đặc thù:
  - `port-coastlines keeps polygon count and first point`: số đa giác bằng số `[` mở mảng con trong file nguồn, điểm đầu bằng `31.29, -22.4`.
  - `planet keeps Phase 1 params valid`: mọi layer `planet` trong `examples/vi-moon.timeline.json` vẫn parse được.
  - `planet ring widens shape bounds to 1.6r`
  - `planet r=0 has empty shape box`
  - `star corona 0 shrinks bounds to body`
  - `orbitPoint at a=π/2 is in front (z>0) when pitch>0`, `orbitPoint at a=0 has z=0`
  - `orbit half=back draws only z<0`: hàm thuần `visibleBodies(p, t, half)` trả rỗng khi vật đang ở phía trước.
  - `tailAngle points away from sun`: `pos (0.5,0.5)`, `sun (0.2,0.5)` cho góc ≈ 0 rad.
  - `asteroid count 60 spread 0.5 bounds cover all rocks`
  - Case biên bắt buộc: `planet r=0`, `star rays=0`, `orbit rx=0`, `comet from=to`, `black-hole r=0`, `asteroid count=1 r=0`.

### Task 6: Nhóm Trái Đất và bản đồ (`globe`, `map-2d`, `cross-section`, `cutaway`)

**Files:**
- Create: `src/geo.ts`, `src/globe.ts`, `map-2d.ts`, `cross-section.ts`, `cutaway.ts`
- Test: `studio/packages/components/test/earth.test.ts`, `geo.test.ts`

**Interfaces:**
- Consumes: `ball`, `paintMap`, `COASTS` (Task 5), `rnd`, `pill`.
- Produces:
  - `geo.ts`:
    - `projectLatLon(lat: number, lon: number, lon0: number): { x: number; y: number; z: number }` trên mặt cầu đơn vị, trục y hướng xuống. Phép chiếu khớp ánh xạ uv của `ball()`: tâm đĩa ứng với kinh độ `rot·180/π`.
    - `equirect(lat: number, lon: number, box: GeoBox, rect: Rect): [number, number]`
    - `fitBox(box: GeoBox, rect: Rect): Rect`: giữ tỉ lệ `Δlon·cos(latGiữa) : Δlat`, căn giữa trong `rect`.
    - `polylinePartial(pts: number[], k: number): number[]`: cắt theo độ dài cung.
    - `COAST_BBOX`: hộp bao của từng đa giác, tính lười, dùng để bỏ qua đa giác nằm ngoài khung.
  - Kiểu dữ liệu: `GeoBox = { lonMin, lonMax, latMin, latMax }`, có `superRefine` bắt `lonMax > lonMin` và `latMax > latMin`. `Rect = { x, y, w, h }`.

| Component | Tham số | Port từ |
|---|---|---|
| `globe` | `{x, y, r: 0..0.45, lon: -180..180 = 106, spin: -30..30 độ/giây = 4, tilt: -0.6..0.6 = -0.18, atmosphere: boolean = true, markers: {lat, lon, label?: ≤20}[] 0..6}`. `budgetMs = 12` | `main.js:paintMap` (loại 0, có `COASTS`), `main.js:ball(0, …)`. Glow `#135aff`, `ring #4ecaff` và `arc #c3ffff` lấy từ `world.js:earth`. Marker khuất khi `z ≤ 0.05`. Nhãn mờ dần theo `z` |
| `map-2d` | `{area: Rect = {x:.1,y:.1,w:.8,h:.8}, box: GeoBox = Việt Nam {lonMin:100, lonMax:112, latMin:8, latMax:24}, style: 'night'\|'paper' = 'night', points: {lat, lon, label?: ≤20, kind: 'dot'\|'pin'}[] 0..8, route: {lat, lon}[] 0..30, grow: 0..1 = 0.5}`. `budgetMs = 6` | Phép chiếu equirect của `main.js:paintMap` (`scale(2048/360, −1024/180)`). Ý tưởng đường tự vẽ và ghim rơi có nảy lấy từ `skills/map-route/template.html` (MIT), không port code three.js |
| `cross-section` | `{x, y, r: 0..0.45, side: 'right'\|'left' = 'right', angle: -0.4..0.4 = 0.02, layers: {name: ≤18, color?: hex, frac: 0..1}[] 1..6, flow: boolean = true, labels: boolean = true}`. `frac` là bán kính ngoài của lớp, tăng dần, lớp cuối bằng 1 | `world.js:furnace`: clip nửa đĩa, gradient `radial` theo lớp, các cung đối lưu chạy hai chiều, đường cong đối lưu `path`, lõi sáng |
| `cutaway` | `{area: Rect, surface: 'ground'\|'ocean'\|'none' = 'ground', strata: {name: ≤18, color?: hex, frac: 0..1}[] 1..6, grow: 0..1 = 0.4, labels: boolean = true}`. `frac` là độ dày tương đối, được chuẩn hóa để tổng bằng 1 | Dải mặt đất, các lớp đất đá và bảng màu `rocks` lấy từ `world.js:descent`. Mặt nạ mở cửa sổ (`destination-in` với `radial`) lấy từ `world.js:underworld`. Nhãn kiểu badge CRUST/MANTLE của `descent` |

- [ ] **Step 1:** Test đặc thù:
  - `projectLatLon(0, lon0, lon0)` cho `(0, 0, 1)`. `projectLatLon(0, lon0+90, lon0)` cho `x ≈ 1`. `projectLatLon(0, lon0+180, lon0)` cho `z ≈ -1`. `projectLatLon(90, *, *)` cho `y ≈ -1`.
  - `fitBox keeps cos(lat) aspect`: với box Việt Nam, tỉ lệ rộng chia cao bằng `12·cos(16°)/16` (sai số 1%).
  - `polylinePartial k=0 gives first point, k=1 all, k=0.5 half length`
  - `map-2d rejects lonMax <= lonMin` tại path `box.lonMax`.
  - `map-2d route with 0 or 1 point draws no line` (case biên).
  - `cross-section rejects non-increasing frac` tại path `layers.1.frac`, và `rejects last frac != 1`.
  - `cutaway normalizes strata to sum 1`
  - `globe with spin != 0 uses full-width envelope for marker labels`
  - `runtime bundle stays under 2 MB` (sau khi build có `COASTS`).

### Task 7: Nhóm vật lý và sơ đồ (`arrow`, `wave`, `particle-field`, `scale-bar`, `size-compare`)

**Files:**
- Create: `src/arrow.ts`, `wave.ts`, `particle-field.ts`, `scale-bar.ts`, `size-compare.ts`
- Test: `studio/packages/components/test/diagram.test.ts`

**Interfaces:**
- Consumes: `drawPlanetBody(ctx, x, y, r, surface, rot, env)` export từ `planet.ts` (Task 5), `tag`/`pill`, `rnd`, `out`, `mod`.
- Produces:

| Component | Tham số | Port từ |
|---|---|---|
| `arrow` | `{from: {x,y}, to: {x,y}, bend: -0.5..0.5 = 0, width: 0.002..0.02 = 0.006, head: 'end'\|'both'\|'none' = 'end', tone: 'accent'\|'ink'\|'danger' = 'accent', dashed: boolean = false, label?: ≤28, labelAt: 0..1 = 0.5, grow: 0..1 = 0.3}` | Đường dẫn của `main.js:tag` (`poly` dài dần theo `out(u)`, chấm gốc). Mũi tên viết mới |
| `wave` | `{x0, x1, y, amplitude: 0..0.3 = 0.08, wavelength: 0.02..1 = 0.2, speed: -2..2 bước sóng/giây = 0.5, kind: 'sine'\|'pulse'\|'standing' = 'sine', tone, showLambda: boolean = false, label?}` | Viết mới. Ký hiệu λ vẽ bằng ngoặc đo của `scale-bar` |
| `particle-field` | `{area: Rect, count: 0..400 = 120, motion: 'drift'\|'inflow'\|'outflow'\|'orbit'\|'brownian' = 'drift', center: {x,y} = {x:.5,y:.5}, speed: 0..2 = 0.5, size: 0.001..0.02 = 0.004, palette: 'accent'\|'ember'\|'ice' = 'accent', seed: int = 7}`. `budgetMs = 6` | Hạt bị hút của `room.js:room` (`u = mod(t·(.36+R()·.38)+R(), 1)`, bán kính `(1−u)²`). Tia lửa cuộn của `world.js:descent`. Kiểu `brownian` là tổng các hàm sin theo seed |
| `scale-bar` | `{from: {x,y}, to: {x,y}, label: ≤20, ticks: 0..100 = 0, side: 'above'\|'below' = 'above', tone, grow: 0..1 = 0.3}` | Ngoặc đo "1 m" của `world.js:interior` (`poly` cùng nắp hai đầu). Thước có vạch và chấm lime của `world.js:mercury` |
| `size-compare` | `{area: Rect, items: {label: ≤16, value: >0, color?: hex, surface?: 'flat'\|'earth'\|'rocky'\|'gas'}[] 2..5, unit: ≤10, showValues: boolean = true, grow: 0..1 = 0.5}` | Thân cầu dùng `drawPlanetBody`. Bố cục viết mới: đặt trên một đường nền, bán kính tỉ lệ với `value` |

  - Hàm thuần được export:
    - `quadPoint(from, to, bend, k): {x, y}`
    - `waveY(kind, x, t, p): number`
    - `particleAt(i: number, t: number, p): { x: number; y: number; a: number }`, dạng đóng, không tích phân qua các frame.
    - `layoutSizes(items, rect): { cx: number; r: number }[]`: bán kính nhỏ nhất 2 px. Item bị kẹp vẫn giữ nhãn và có thêm chú thích tỉ lệ dạng `1 : 109`.
  - `formatVi` (Task 8) được dùng cho giá trị trong `size-compare`. Task 8 export hàm này. Nếu Task 7 làm trước thì tạo `formatVi` trong `text.ts` ngay ở task này, và Task 8 chỉ dùng lại.

- [ ] **Step 1:** Test đặc thù:
  - `arrow from == to draws nothing and bounds are empty` (case biên, kèm kiểm proxy hữu hạn ở Task 2).
  - `quadPoint bend 0 is linear midpoint at k=0.5`
  - `standing wave has nodes at multiples of λ/2 for any t`
  - `wave amplitude 0 is flat` (case biên)
  - `particleAt is order independent`: gọi theo thứ tự `t = 3, 1, 3` cho cùng kết quả ở `t = 3`.
  - `inflow particles approach center as phase → 1`
  - `particle-field count 0 draws nothing` (case biên)
  - `layoutSizes radii proportional to values`, `clamps Moon vs Sun (1:400) to min 2 px and keeps label`
  - `size-compare strict case at 9:16 with 5 long labels has no overlap`

### Task 8: Nhóm dữ liệu (`number-counter`, `bar-chart`, `line-chart`, `timeline-axis`)

**Files:**
- Create: `src/number-counter.ts`, `bar-chart.ts`, `line-chart.ts`, `timeline-axis.ts`. Thêm `formatVi` vào `text.ts` nếu Task 7 chưa thêm.
- Test: `studio/packages/components/test/data.test.ts`

**Interfaces:**
- Produces:
  - `formatVi(n: number, decimals: number): string`: dấu chấm ngăn hàng nghìn, dấu phẩy thập phân, dấu trừ ASCII.

| Component | Tham số | Nguồn |
|---|---|---|
| `number-counter` | `{x, y, from: number = 0, to: number, decimals: 0..3 = 0, prefix?: ≤6, suffix?: ≤12, size: 0.04..0.2 = 0.09, label?: ≤32, grow: 0..1 = 0.5}` | Ý tưởng đếm lên và định dạng số từ `skills/graph/template.html` (MIT). Khung chữ theo `main.js:badge`, chữ chính có bóng lệch theo tiêu đề của `end.js:orbit` |
| `bar-chart` | `{area: Rect, bars: {label: ≤14, value: ≥0, color?: hex}[] 1..8, max?: >0, unit?: ≤10, orientation: 'vertical'\|'horizontal' = 'vertical', stagger: 0..0.5 = 0.12, showValues: boolean = true, highlight?: int, grow: 0..1 = 0.5}` | Viết mới. Cột có cạnh trên sáng và bóng chân cột theo checklist thẩm mỹ |
| `line-chart` | `{area: Rect, series: {name: ≤16, points: number[] 1..60, color?: hex}[] 1..3, xLabels?: string[] (≤10 ký tự mỗi nhãn), yMin?, yMax?, unit?: ≤10, tip: boolean = true, grow: 0..1 = 0.6}` | Ý tưởng đường tự vẽ, chấm đầu nhọn có quầng sáng và số chạy theo đầu nhọn từ `skills/graph/template.html` (MIT) |
| `timeline-axis` | `{from: {x,y}, to: {x,y}, events: {at: 0..1, label: ≤24, date?: ≤14}[] 1..8, cursor?: 0..1, grow: 0..1 = 0.5}` | Viết mới. Nhãn xen kẽ trên và dưới trục. Nhãn đi qua `pill` |

  - Hàm thuần được export:
    - `barLayout(p, rect): { x: number; y: number; w: number; h: number }[]`: `max` bằng 0 thì mọi cột cao 0.
    - `scaleSeries(series, rect, yMin?, yMax?): number[][]`: chuỗi phẳng thì nới miền giá trị ±1, hoặc ±1% nếu giá trị khác 0.
    - `axisLabels(p, rect): { side: 'above' | 'below'; box: Box }[]`

- [ ] **Step 1:** Test đặc thù:
  - `formatVi(12742, 0) === "12.742"`, `formatVi(3.5, 1) === "3,5"`, `formatVi(-1200, 0) === "-1.200"`, `formatVi(0.004, 2) === "0,00"`.
  - `number-counter bounds use the widest of from and to`: `from 0`, `to 1000000` cho bề rộng bằng bề rộng của `"1.000.000"`.
  - `number-counter holds final value after grow`: hàm thuần `counterValue(p, life)` ở `life = grow` và `life = 1` đều bằng `to`.
  - `bar-chart all zero values gives zero heights without NaN` (case biên)
  - `bar-chart 8 bars at 9:16 with 14-char labels wraps to 2 lines and passes qa` (case `strict`)
  - `line-chart single point draws a dot`, `flat series does not produce NaN` (case biên)
  - `timeline-axis alternates label sides`, `8 events at 9:16 produce no overlap` (case `strict`)

### Task 9: Nhóm nhân vật và đạo cụ (`character`, `cup`, `laptop`, `plant`)

**Files:**
- Create: `src/character.ts`, `cup.ts`, `laptop.ts`, `plant.ts`, `src/rig.ts`
- Test: `studio/packages/components/test/character.test.ts`

**Interfaces:**
- Produces:
  - `rig.ts`:
    - `elbow(x: number, y: number, x2: number, y2: number, side: 1 | -1, len: number): [number, number]` là bản port phép giao hai đường tròn của `room.js:arm`. Khi khoảng cách bằng 0, khuỷu tay nằm ngay dưới vai một đoạn `len`.
    - `gazeOffset(eye: {x,y}, look: {x,y}, maxR: number): {gx, gy}`: kẹp trong bán kính mắt. Vector bằng 0 thì cho `(0, 0)`.
    - `blinkAt(seed: number, local: number): number` trong khoảng 0..1. Khoảng cách giữa hai lần chớp từ 2.6 tới 4.2 s, lấy từ `rnd(seed)`, mỗi lần chớp dài 0.11 s.
    - `follow(local: number, delay: number, dur?: number): number`. Mắt dẫn trước ở 0.15 s, đầu theo ở 0.30 s, vai ở 0.45 s.

| Component | Tham số | Port từ |
|---|---|---|
| `character` | `{x, y, scale: 0.1..1.2 = 0.5, facing: 'left'\|'right' = 'right', expression: 'neutral'\|'happy'\|'surprised'\|'worried'\|'thinking' = 'neutral', look: {x,y} \| 'camera' = 'camera', pose: 'idle'\|'point'\|'hold'\|'wave'\|'shrug' = 'idle', pointAt?: {x,y}, outfit: 'jacket'\|'lab'\|'casual' = 'jacket', talk: boolean = false, blink: boolean = true}`. `budgetMs = 6` | `room.js:pilot`: đầu, tóc với các lọn cắt sắc và viền phản sáng, mắt clip với con ngươi theo `gaze`, lông mày, miệng thường (`path`) và miệng mở (`el`), áo khoác và huy hiệu, nhịp thở `sin(3.1t)`. Tay lấy từ `room.js:arm` và `room.js:hand(open)`. **Không** giữ vũ đạo theo giờ tuyệt đối của bản gốc (`bell(t, 2.16, …)`, các mốc chớp mắt cố định). Mọi thứ đó đổi thành tham số cộng với `local`. `talk` mở miệng theo `0.5+0.5·sin(2π·7·local + seed)` |
| `cup` | `{x, y, scale: 0.05..0.6 = 0.2, angle: -3.2..3.2 = 0, level: 0..1 = 1, steam: boolean = true, float: 0..1 = 0, spill: boolean = false}` | `room.js:cup`. Bóng tiếp xúc lấy từ `room.js:room` (`dot` bóng dưới cốc, mờ dần khi `float` tăng). Giọt cà phê lấy từ vòng lặp giọt của `room.js:room`, theo dạng đóng của `local` |
| `laptop` | `{x, y, scale: 0.05..0.6 = 0.25, angle = 0, screen: 'radar'\|'bars'\|'off'\|'text' = 'radar', screenText?: ≤16}` | `room.js:laptop` (biến dạng nghiêng, vòng radar, quạt quét, các thanh) |
| `plant` | `{x, y, scale: 0.05..0.6 = 0.25, sway: 0..1 = 0.3, pull: 0..1 = 0}` | `room.js:foliage` |

- [ ] **Step 1:** Test đặc thù:
  - `elbow keeps both segments at len`: khoảng cách từ khuỷu tay tới vai và tới bàn tay đều bằng `len` (sai số 0.5) khi `d < 2·len`.
  - `elbow with zero distance is finite` (ứng với case `pointAt` trùng vai)
  - `gazeOffset clamps to maxR and is zero for zero vector`
  - `blinkAt is deterministic and blinks at least once in 5 s`
  - `follow order: eyes before head before shoulders`: ở `local = 0.2`, `follow(·,0.15) > follow(·,0.30) > follow(·,0.45)`.
  - `character facing left mirrors bounds around x`
  - `cup float 1 removes contact shadow`: hàm thuần `shadowAlpha(float)` trả 0.
  - Case biên: `character pointAt = shoulder`, `look = vị trí đầu`, `cup level 0`, `laptop screenText 16 ký tự có dấu`.

### Task 10: Nhóm chữ (`title-card`, `callout`, `quote`)

**Files:**
- Create: `src/title-card.ts`, `callout.ts`, `quote.ts`
- Test: `studio/packages/components/test/text-components.test.ts`

**Interfaces:**
- Consumes: `fitText`, `pill`, `pillBox`, `out`, `S`.

| Component | Tham số | Port từ |
|---|---|---|
| `title-card` | `{title: ≤40, subtitle?: ≤48, x = 0.5, y = 0.4, size: 0.05..0.14 = 0.09, shadow: boolean = true, grow: 0..1 = 0.3}`. Tiêu đề tối đa 2 dòng, phụ đề tối đa 1 dòng | Tiêu đề của `end.js:orbit` (lớp chữ bóng lệch `(3, 7)` màu mực dưới lớp chữ cream, trượt lên và phóng từ 0.92 tới 1). Phụ đề dùng `badge`, xuất hiện trễ |
| `callout` | `{target: {x,y}, at: {x,y}, text: ≤40, tone: 'accent'\|'ink' = 'accent', grow: 0..1 = 0.25}` | `main.js:tag`: chấm ở điểm đích, đường dẫn mọc theo `out(u)`, đoạn gãy ngang +43 px, badge. Đường dẫn neo vào cạnh gần nhất của pill |
| `quote` | `{text: ≤160, author?: ≤40, x = 0.5, y = 0.5, w: 0.3..0.9 = 0.7, size: 0.03..0.08 = 0.05, mark: boolean = true, grow: 0..1 = 0.5}`. Tối đa 5 dòng, từng từ hiện dần theo `grow` | Viết mới |

- [ ] **Step 1:** Test đặc thù:
  - `title-card 40-char Vietnamese title at 9:16 stays in safe area` (case `strict`: `"Vì sao Mặt Trăng mỗi năm lại xa Trái Đất"`).
  - `title-card title bounds equal fitText result`
  - `callout at == target is finite and draws only the pill` (case biên)
  - `callout leader anchors to nearest pill edge`: hàm thuần `leaderAnchor(target, box)` cho target ở bên trái thì trả điểm giữa cạnh trái.
  - `quote 160 chars wraps to ≤5 lines inside w`, `quote reveals words in order`: hàm thuần `wordsShown(text, life, grow)` đơn điệu không giảm.

### Task 11: Tích hợp và nghiệm thu Phase 5

**Files:**
- Create: `studio/examples/vi-gallery.timeline.json`
- Modify: `studio/packages/cli/src/main.ts` (`validate` truyền `budgetOf` vào `qa`), `README.md` (danh sách component), `docs/superpowers/specs/spike-notes.md`
- Test: `studio/packages/components/test/catalog.test.ts`, `studio/packages/cli/test/cli.int.test.ts` (thêm case)

**Interfaces:**
- Consumes: mọi component, `qa` có `budgetOf`, `studio validate`, `studio render`, `studio catalog`.

- [ ] **Step 1:** Viết test:
  - `catalog has at least 20 components across all 7 groups`: kỳ vọng `catalog().length ≥ 20`. Với plan này con số là 28: 3 component của Phase 1 cộng 25 component mới.
  - `every group has at least 3 components except base`
  - `vi-gallery validates at 16:9, 9:16 and 1:1 with zero warnings`: thay `meta.aspect` rồi chạy `validate`, exit 0, không có warning nào.
  - `validate reports heavy-shot for a shot with 3 globes`
  - `render vi-gallery --proof at 9:16 produces mp4`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Viết `vi-gallery.timeline.json`: 6 shot, dùng ít nhất 12 component khác nhau, chủ đề "Từ Trái Đất ra Hệ Mặt Trời", lời đọc tiếng Việt.
- [ ] **Step 4:** Chạy `npm test`, `npm run test:chrome`, `npm run golden`. Expected: tất cả PASS. Đo kích thước `studio catalog` (byte, và số token ước lượng bằng byte chia 3.5), ghi vào `spike-notes.md` để Phase 3 biết catalog chiếm bao nhiêu ngữ cảnh của model local 128k.
- [ ] **Step 5:** Mở `studio preview examples/vi-gallery.timeline.json` ở cả ba aspect và mở `studio gallery`. Người dùng duyệt lần cuối.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): component library v1`

---

## Hoàn thành Phase 5 khi

- `npm test`, `npm run test:chrome` và `npm run golden` đều PASS trên host.
- `studio catalog` liệt kê 28 component chia 7 nhóm, mỗi component có `description` có "Dùng khi", có `cases` và có golden.
- `studio gallery --watch` hiển thị mọi component ở hai theme, và tự tải lại khi sửa code.
- `studio new-component` cùng mục hướng dẫn trong `AGENTS.md`/`CLAUDE.md` đủ để Claude Code hoặc Codex thêm một component mới, và component đó đi qua mọi cổng kiểm tra mà không cần sửa hạ tầng.
- `examples/vi-gallery.timeline.json` render được ở 16:9, 9:16 và 1:1, QA không báo warning.
