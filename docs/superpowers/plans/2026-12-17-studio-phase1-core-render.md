# Studio Phase 1: lõi, demo xem trước và render, kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Người dùng sửa `timeline.json` và thấy bản demo trong trình duyệt cập nhật ngay. Chạy `studio render` ra MP4 cho cả hai loại job (`timeline`, `template`), chữ tiếng Việt đủ dấu, timeline render được ở 16:9, 9:16 và 1:1.

**Kiến trúc:** npm workspaces trong `studio/`, chạy thẳng trên host.
- `schema` (zod) định nghĩa job.
- `core` gồm resolver dùng mốc ước lượng, layout theo aspect và QA.
- `components` gồm thư viện vẽ port từ `skills/kutzergast/assets/studio/main.js` và các component có tham số.
- `runtime` là bundle trình duyệt (esbuild IIFE), dùng chung cho player và renderer.
- `preview` là server HTTP nhỏ, phục vụ player và có live reload qua SSE.
- `renderer` dùng puppeteer-core với Chrome hệ thống (giống `render.cjs` của kutzergast, đã chạy được trên máy này), ffmpeg, nhiều worker.
- `templates` bọc `skills/<t>/build.py`.
- `cli` là điểm vào.

Phase này chưa có giọng đọc, LLM hay editor UI.

**Tech Stack:** Node 22.12+, TypeScript 5, zod 4, vitest 3, esbuild, `puppeteer-core` `25.19.0` (ghim đúng, giống `skills/kutzergast/assets/studio/package.json`), Chrome hệ thống, ffmpeg/ffprobe, Python 3.9+ (template), Be Vietnam Pro (`@fontsource/be-vietnam-pro`, OFL).

**Spec:** `docs/superpowers/specs/2026-12-17-studio-design.md`

## Global Constraints

- Chạy trên host, không dùng Docker. Lệnh chuẩn: `cd studio && npm install`, `npm test`, `npm run studio -- <lệnh>`.
- Kích thước khung: `16:9` → 1920x1080, `9:16` → 1080x1920, `1:1` → 1080x1080. `fps` mặc định 30.
- Vùng an toàn: 9:16 là `{x:100, y:220, w:880, h:1280}`. 16:9 là `{x:96, y:54, w:1728, h:972}`. 1:1 là `{x:54, y:54, w:972, h:972}`.
- `lang` chỉ nhận `"vi"`. Mọi chuỗi được chuẩn hóa NFC. Mọi chữ trên hình dùng font có glyph tiếng Việt.
- LLM không ghi giây. `cue` là `{word:int>=0}` hoặc `{at:number 0..1}`, không có trường nào khác.
- Code port từ kutzergast (MIT, của người dùng) phải giữ nguyên comment gốc, thêm dòng ghi nguồn `// ported from skills/kutzergast/assets/studio/<file>`.
- Không đổi hành vi các skill gốc. Chỉ sửa `kit/anim.py` theo đúng Task 10, có giữ tương thích.
- Không commit `studio.config.json`, `projects/`, `out/`.
- Các bước commit chỉ thực hiện khi người dùng cho phép rõ ràng. Message dạng `feat(studio): ...`, không có dòng attribution.

## Review Focus

1. **Sửa JSON thành sai cú pháp trong lúc player đang mở.** Player không được trắng màn hay crash. Nó giữ frame hợp lệ gần nhất và hiện lỗi `path: message` trên overlay. Sửa lại đúng thì tự hồi phục. (Task 7)
2. **Đổi aspect làm chữ tràn.** QA báo `out-of-safe-area` và player khoanh đỏ hộp bị tràn, không im lặng render. (Task 4, 7)
3. **Chữ tiếng Việt mất dấu.** `document.fonts.check` trả true cả khi không có face nào khớp, nên kiểm bằng `document.fonts.load`. Text dạng NFD từ LLM làm sai giới hạn độ dài, nên schema chuẩn hóa NFC. (Task 2, 6, 10)
4. **Render bị ngắt giữa chừng, hoặc một worker lỗi.** Không để lại MP4 hỏng ở đường dẫn đích. Mọi đoạn tạm bị xóa và lỗi của worker được báo kèm số hiệu. (Task 8, 9)
5. **`cue.word` vượt số từ, hoặc `cue` có cả `word` lẫn `at`.** Schema từ chối kèm đường dẫn lỗi rõ ràng, để Phase 3 gửi lại cho model sửa. (Task 2)

---

## Cấu trúc file

```
AGENTS.md, CLAUDE.md                       hướng dẫn chung cho Codex/OpenCode/Claude (cùng nội dung)
skills/kutzergast/                         skill gộp từ ~/Desktop/Hoạt hình giải thích khoa học
studio/
  package.json (workspaces), tsconfig.base.json, vitest.config.ts, .gitignore
  packages/schema/src/{timeline.ts,template.ts,index.ts}
  packages/core/src/{words.ts,resolve.ts,layout.ts,qa.ts,index.ts}
  packages/components/src/{draw.ts,define.ts,registry.ts,theme.ts,background.ts,planet.ts,label.ts,index.ts}
  packages/runtime/src/{motion.ts,captions.ts,frame.ts,fonts.ts,entry.ts}, fonts/, build.ts
  packages/preview/src/{server.ts,player.html,player.ts}
  packages/renderer/src/{chrome.ts,encode.ts,render.ts,index.ts}
  packages/templates/src/{schemas.ts,run.ts,index.ts}
  packages/cli/src/{main.ts,doctor.ts}
  examples/{vi-moon.timeline.json,vi-graph.template.json}
kit/anim.py, kit/fonts/*-vietnamese-*.woff2   (Task 10)
```

---

### Task 1: Khung repo, gộp kutzergast, kiểm tra môi trường

**Files:**
- Đã có sẵn (commit lúc lập plan): `skills/kutzergast/**`, `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), các mục studio trong `.gitignore`
- Create: `studio/package.json`, `studio/tsconfig.base.json`, `studio/vitest.config.ts`, `studio/.gitignore`, `studio/packages/cli/src/doctor.ts`
- Modify: `README.md` (thêm `/kutzergast` vào bảng style, ghi tác giả và MIT)
- Test: `studio/packages/cli/test/doctor.test.ts`

**Interfaces:**
- Produces:
  - `doctor(): Promise<{ ok: boolean; checks: { name: string; ok: boolean; detail: string }[] }>`. Các mục kiểm tra: `node>=22.12`, `ffmpeg` có `libx264`, `ffprobe`, `chrome` (lấy từ `CHROME` hoặc các đường dẫn mặc định, giống danh sách `exe` trong `skills/kutzergast/assets/studio/render.cjs`), `python3>=3.9`, `videotoolbox` (chỉ thông tin, không bắt buộc).
  - `findChrome(): string | null`, dùng lại ở Task 8.
- `AGENTS.md` ghi: chạy trên host, không dùng Docker; lệnh test; quy tắc commit; LLM chỉ sinh JSON; cách thêm component (Task 5).

- [ ] **Step 1:** Kiểm tra kutzergast (đã copy vào `skills/kutzergast/`) còn chạy: `node skills/kutzergast/scripts/create.cjs /tmp/kz-test`, sau đó trong `/tmp/kz-test` chạy `npm ci --ignore-scripts` và `node render.cjs check desk`. Expected: in `Ready`.
- [ ] **Step 2:** Viết test:
  - `doctor reports each check with name and detail`
  - `findChrome honors CHROME env`: đặt `CHROME` thành một file tạm tồn tại thì hàm trả đúng đường dẫn đó.
- [ ] **Step 3:** Chạy `cd studio && npm install && npm test`. Expected: FAIL.
- [ ] **Step 4:** Cài đặt `doctor.ts`, rồi chạy lại. Expected: PASS.
- [ ] **Step 5 (spike):** Mở Chrome hệ thống bằng `puppeteer-core` 25.19.0, vẽ một canvas rồi gọi `toDataURL`. Ghi phiên bản Chrome vào `docs/superpowers/specs/spike-notes.md`. Sau đó chạy `bash kit/setup.sh` trên host, rồi `echo '{}' > /tmp/g.json && python3 skills/graph/build.py /tmp/g.json`. Expected: in `done:`. Ghi kết quả và thời gian render vào `docs/superpowers/specs/spike-notes.md`.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): scaffold, import kutzergast skill, doctor`

### Task 2: Schema job

**Files:**
- Create: `studio/packages/schema/src/timeline.ts`, `template.ts`, `index.ts`, `studio/examples/vi-moon.timeline.json`
- Test: `studio/packages/schema/test/timeline.test.ts`

**Interfaces:**
- Produces:
  - `TimelineJob`, `Shot`, `Layer`, `Cue`, `TemplateJob`, `Job` (zod schema, kèm type `z.infer`).
  - `parseJob(input: unknown): { ok: true; job: Job } | { ok: false; errors: { path: string; message: string }[] }`. Path nối bằng dấu chấm, ví dụ `shots.0.layers.1.enter.cue.word`.
  - `jobJsonSchema(): object`, dùng `z.toJSONSchema`.
  - `words(narration: string): string[]`, tách theo khoảng trắng và bỏ chuỗi rỗng. Đây là định nghĩa "từ" duy nhất trong toàn bộ studio.

Ràng buộc trường:
- `version: 1`, `kind: "timeline"`.
- `meta.aspect ∈ {"16:9","9:16","1:1"}`, `meta.fps ∈ {24,25,30}`, `meta.targetSeconds` từ 5 tới 600, `meta.lang: "vi"`, `meta.title` ≤ 80 ký tự.
- `style ∈ {"nebula","paper"}`. `voice: { preset: string }` (Phase 1 chỉ parse). `music: { mode: "procedural"|"file"|"none"; bpm?: 40..220; file?: string }`.
- `shots` có 1–60 phần tử. `id` khớp `/^[a-z0-9-]{1,40}$/` và không trùng. `narration` ≤ 400 ký tự.
- `layers` có 1–12 phần tử. `depth` từ -1 tới 1. `camera.move ∈ {static,push-in,pull-out,pan-left,pan-right}`, `amount` từ 0 tới 0.3.
- `transition ∈ {cut,fade}`, `captions ∈ {auto,none}`, `enter.anim`/`exit.anim ∈ {pop,fade,slide-left,slide-up,drop}`.
- `hold` từ 0 tới 5, `minSeconds` từ 0.5 tới 30.
- `sfx[]: { name: /^[a-z][a-z0-9_-]*$/, cue }`.
- `params`: `z.record(z.unknown())`. Params được kiểm theo từng component ở Task 5 và Task 11.
- Mọi chuỗi (kể cả chuỗi lồng trong `params`) được `preprocess` bằng `normalize('NFC')`.

- [ ] **Step 1:** Viết test:
  - `parses examples/vi-moon.timeline.json`: ok = true.
  - `rejects duplicate shot id`: path `shots.1.id`.
  - `rejects cue word beyond narration`: narration 5 từ, `{word:5}` cho path `shots.0.layers.1.enter.cue.word`.
  - `rejects cue with both word and at`
  - `rejects absolute seconds`: `{at: 2.5}` bị từ chối.
  - `rejects lang en`
  - `normalizes NFD to NFC`: `"Trài"` sau parse bằng `"Trài"`.
  - `parses template job`
  - `jobJsonSchema has a union on kind`
- [ ] **Step 2:** Chạy `npx vitest run packages/schema`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Dùng `z.discriminatedUnion('kind', ...)`. Kiểm `cue.word` bằng `superRefine` ở cấp Shot. Ở bước này `template` chỉ là `z.string()`, Task 10 mới siết lại. Viết `vi-moon.timeline.json` gồm 3 shot, 16:9, dùng `background`, `planet`, `label`.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): job schema`

### Task 3: Mốc thời gian ước lượng và resolver

**Files:**
- Create: `studio/packages/core/src/words.ts`, `resolve.ts`
- Test: `studio/packages/core/test/resolve.test.ts`

**Interfaces:**
- Consumes: `TimelineJob`, `words()` (Task 2).
- Produces:
  - `type WordTiming = { w: string; s: number; e: number }` (giây, tính từ đầu shot)
  - `estimateWords(narration: string, opts?: { sylPerSec?: number; pauseAfterPunct?: number }): WordTiming[]`. Mặc định `sylPerSec = 4.0`, `pauseAfterPunct = 0.25` cho các dấu `. , ? ! ;`.
  - `resolve(job: TimelineJob, timings: Record<string, WordTiming[]>, audio?: Record<string, string>): Resolved`. Phase 2 truyền mốc thật và đường dẫn wav vào đúng hàm này.
  - `type Resolved = { meta; style; music; duration: number; shots: RShot[]; captions: { text: string; start: number; end: number }[]; sfx: { name: string; at: number }[]; audio: { shot: string; file: string; at: number }[]; warnings: Warning[] }`
  - `type Warning = { code: 'overrun' | 'underrun' | 'out-of-safe-area' | 'overlap'; message: string; shot?: string; layer?: number; box?: Box }`
  - `RShot = Shot & { start: number; end: number; layers: (Layer & { enterAt: number | null; exitAt: number | null })[] }`

Quy tắc, mỗi quy tắc đều có test:
- Độ dài shot = `max(minSeconds ?? 1.5, (từ cuối).e + 0.35) + (hold ?? 0)`. Narration rỗng thì độ dài shot = `minSeconds ?? 1.5`.
- `{word:n}` → `start + timings[n].s`. `{at:f}` → `start + f·(end − start)`.
- Caption `auto`: gom từ thành cụm tối đa 42 ký tự, cắt sau dấu câu nếu có.
- `duration > targetSeconds·1.1` sinh `overrun`. `duration < targetSeconds·0.8` sinh `underrun`. Message ghi số giây lệch với 1 chữ số thập phân.
- Một âm tiết là một token cách nhau bởi khoảng trắng. Số chỉ gồm chữ số được tính là `ceil(len/2)` âm tiết.

- [ ] **Step 1:** Viết test:
  - `estimateWords("Mặt Trăng xa dần.")` cho 4 từ, `s[0] = 0`, `e[3] ≈ 1.0` (sai số 0.01).
  - `shot length = last word end + 0.35`
  - `minSeconds wins when narration short`
  - `cue word maps to absolute seconds`: shot hai bắt đầu ở 1.35, từ số 2 có `s = 0.5`, vậy `enterAt = 1.85`.
  - `cue at maps to fraction`
  - `captions split at 42 chars`
  - `overrun warning`: target 5, thực tế 9, message chứa `"4.0"`.
  - `audio entries placed at shot start`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): timing estimate and resolver`

### Task 4: Layout theo aspect và QA bố cục

**Files:**
- Create: `studio/packages/core/src/layout.ts`, `qa.ts`
- Test: `studio/packages/core/test/layout.test.ts`, `qa.test.ts`

**Interfaces:**
- Produces:
  - `type Aspect = '16:9' | '9:16' | '1:1'`, `type Box = { x: number; y: number; w: number; h: number; kind: 'text' | 'shape' }` (pixel)
  - `frameSize(a: Aspect): { w: number; h: number }`, `safeArea(a: Aspect): Box`
  - `qa(resolved: Resolved, boundsOf: (layer: Layer, aspect: Aspect) => Box[]): Warning[]`. Box `text` ngoài safe area sinh `out-of-safe-area`, kèm `shot`, `layer`, `box`. Hai box `text` trong cùng shot giao nhau quá 10% diện tích box nhỏ hơn sinh `overlap`.

- [ ] **Step 1:** Viết test cho `frameSize` và `safeArea` (3 aspect mỗi hàm), `qa flags text outside safe area`, `qa ignores shapes outside safe area`, `qa flags overlapping labels`, `warning carries shot, layer index and box`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): aspect layout and layout QA`

### Task 5: Thư viện vẽ (port từ kutzergast) và 3 component đầu tiên

**Files:**
- Create: `studio/packages/components/src/draw.ts`, `define.ts`, `registry.ts`, `theme.ts`, `background.ts`, `planet.ts`, `label.ts`, `index.ts`
- Test: `studio/packages/components/test/draw.test.ts`, `components.test.ts`

**Interfaces:**
- Consumes: `Aspect`, `Box`, `frameSize`, `safeArea` (Task 4).
- Produces:
  - `draw.ts`: port các helper trong `skills/kutzergast/assets/studio/main.js`: `sat, mix, lin, ss, S, ramp, bell, out, mod, rnd, el, dot, ring, arc, rect, poly, path, grad, radial, glow, shine, text, grain, tag, badge`. Bản gốc dùng biến toàn cục `c` và hằng `W=1920, H=1080`. Bản port nhận `ctx` làm tham số đầu tiên, nhận kích thước qua `env`, giữ nguyên công thức. Hàm thuần (`sat`, `mix`, `ss`, `rnd`…) export riêng để test.
  - `type Env = { w: number; h: number; aspect: Aspect; t: number; enter: number; exit: number; theme: Theme; font: string }`
  - `defineComponent<P>(c: { name: string; description: string; params: z.ZodType<P>; example: P; draw(ctx: CanvasRenderingContext2D, p: P, env: Env): void; bounds(p: P, env: Pick<Env,'w'|'h'|'aspect'>): Box[] })`
  - `registry: Map<string, Component>`, `getComponent(name)` (ném lỗi `Unknown component: <name>`), `catalog(): { name; description; params: object; example }[]`
  - `themes: Record<'nebula' | 'paper', Theme>`, với `Theme = { bg: [string, string]; ink: string; accent: string[]; glow: string }`. `nebula` lấy bảng màu của `space()` trong `main.js`.

Ba component:
- `background {stars: 0..400 = 120, haze: boolean = true}`: dựng theo `space()` của kutzergast, sao vẽ bằng `rnd(seed cố định)`.
- `planet {x, y, r: 0..1, color, label?: ≤24 ký tự, bands?: 0..6}`: dựng theo `ball()` và `glow()`. Có phía tối, viền sáng, glow. `r` tính theo `min(w,h)`. Label dùng `tag()`.
- `label {x, y: 0..1, text: ≤40 ký tự, tone: 'accent' | 'ink'}`: dùng `tag()`. Độ rộng chữ ước lượng = `0.56 · fontSize · số ký tự`, `fontSize = 0.035·min(w,h)`.

Cách thêm component mới được ghi vào `AGENTS.md`: một file trong `components/src/`, đăng ký trong `index.ts`, có `example` qua được test bounds ở cả 3 aspect.

- [ ] **Step 1:** Viết test:
  - `draw.ts` pure: `sat(2) === 1`, `ss(0.5) === 0.5`, `rnd(18)()` giống giá trị của công thức gốc.
  - `catalog lists background, planet, label with JSON Schema params`
  - `rejects planet r > 1`
  - `unknown component throws`
  - `example bounds stay inside safe area at all 3 aspects`: 3 component × 3 aspect, `qa` không sinh warning.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt. Hàm `draw` của component được kiểm qua ảnh ở Task 7 và Task 8.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): drawing kit from kutzergast and first components`

### Task 6: Runtime trình duyệt dùng chung

**Files:**
- Create: `studio/packages/runtime/src/motion.ts`, `captions.ts`, `frame.ts`, `fonts.ts`, `entry.ts`, `studio/packages/runtime/build.ts`
- Create: `studio/packages/runtime/fonts/` gồm `be-vietnam-pro-{latin,vietnamese}-{400,600,700}-normal.woff2` và `OFL-bevietnampro.txt`
- Test: `studio/packages/runtime/test/motion.test.ts`, `captions.test.ts`

**Interfaces:**
- Consumes: `Resolved` (Task 3), `getComponent` và `themes` (Task 5), `frameSize` (Task 4).
- Produces:
  - `cameraAt(move, amount, p): { scale; dx; dy }`: `push-in` cho scale từ 1 tới `1+amount`, `pull-out` ngược lại, `pan-*` cho dx từ 0 tới ∓`amount·w`. Easing `easeInOutCubic`.
  - `enterAt(anim, k): { alpha; scale; dx; dy }`: `pop` overshoot, scale đạt 1.08 ở k = 0.7 rồi về 1. `drop` có dy từ −0.3·h về 0. Thời lượng vào và ra là 0.45 s.
  - `wrapCaption(text, maxChars): string[]`, tối đa 2 dòng.
  - `drawFrame(ctx, resolved, t: number, opts?: { showBounds?: boolean }): void`. Tìm shot chứa t, áp camera (layer sâu chịu hệ số `1 − 0.5·depth`), vẽ layer theo `depth` tăng dần, áp enter/exit. Transition `fade` hòa 0.3 s. Caption vẽ cuối, ở 82% chiều cao (9:16 là 70%), chữ trắng viền đậm, font Be Vietnam Pro 700. `showBounds` khoanh hộp, hộp có warning thì viền đỏ.
  - `ensureFonts(): Promise<void>`: dùng `document.fonts.load('600 48px "Be Vietnam Pro"', 'ữỗặẫ')`. Nếu danh sách rỗng hoặc có face chưa `loaded` thì ném `Vietnamese font missing`.
  - `build.ts` xuất ra `dist/runtime.js` (IIFE, gán `window.studio = { drawFrame, ensureFonts, frameSize }`), font được nhúng dạng data URL.

- [ ] **Step 1:** Viết test:
  - `cameraAt('push-in', 0.1, 1).scale === 1.1`
  - `cameraAt('static', 0.3, 0.5)` là đồng nhất.
  - `enterAt('pop', 0.7).scale ≈ 1.08`
  - `enterAt('fade', 0).alpha === 0`
  - `wrapCaption` cắt ở khoảng trắng gần giữa câu, không vượt 2 dòng.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt, chạy `npm run build -w runtime` và kiểm tra có `dist/runtime.js`.
- [ ] **Step 4:** Chạy lại test, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): shared browser runtime`

### Task 7: Player xem trước có live reload (`studio preview`)

**Files:**
- Create: `studio/packages/preview/src/server.ts`, `player.html`, `player.ts`
- Test: `studio/packages/preview/test/preview.int.test.ts`

**Interfaces:**
- Consumes: `parseJob`, `estimateWords`, `resolve`, `qa`, `getComponent`, `dist/runtime.js`.
- Produces:
  - `startPreview(jobPath: string, opts?: { port?: number; timings?: () => Record<string, WordTiming[]> }): Promise<{ url: string; close(): Promise<void> }>`. Server chỉ nghe `127.0.0.1`, chỉ dùng `node:http` và `fs.watch`, không thêm dependency. **Watch thư mục cha rồi lọc theo tên file**, không watch thẳng file. Trên macOS, kiểu lưu ghi-file-tạm-rồi-rename (Vim, LLM agent, tool Write) làm watcher trên file ngừng bắn.
  - Route `GET /` trả player. `GET /runtime.js` trả bundle. `GET /state` trả `{ ok: true, resolved } | { ok: false, errors }`. `GET /events` là SSE, gửi `state` mỗi khi file job đổi (debounce 150 ms).
  - Player: canvas theo aspect, nút play/pause, thanh tua, phím mũi tên bước từng frame, nút bật tắt hộp bao, danh sách warning (bấm vào thì nhảy tới shot), overlay lỗi schema. Port giao diện và cách điều khiển từ `skills/kutzergast/assets/studio/Studio.html`. Phát dựa trên `requestAnimationFrame` và đồng hồ thực, nên có thể bỏ frame.
  - Khi `/state` trả lỗi, player **giữ resolved hợp lệ gần nhất** và hiện overlay lỗi.

- [ ] **Step 1:** Viết test tích hợp (puppeteer-core + Chrome hệ thống, dùng chung `chrome.ts` của Task 8, nên Task 8 viết `launchChrome()` trước):
  - `serves player and valid state`: `/state` trả ok, mở trang thì canvas có kích thước 1920x1080.
  - `pushes new state on file change`: sửa `narration` trong file tạm, trong 2 s trang nhận được duration mới.
  - `keeps last good frame on invalid JSON`: ghi `{` vào file, overlay hiện lỗi, canvas không trắng (pixel giữa khung khác màu nền trắng). Ghi lại JSON đúng thì overlay biến mất.
  - `reloads after atomic save`: ghi `timeline.json.tmp` rồi `rename` đè lên file job, trang vẫn nhận state mới. Làm 3 lần liên tiếp.
  - `listens on 127.0.0.1 only`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS. Tự mở player với `examples/vi-moon.timeline.json`, đổi aspect sang `9:16` rồi kiểm tra bằng mắt.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): live preview player`

### Task 8: Renderer một worker

**Files:**
- Create: `studio/packages/renderer/src/chrome.ts`, `encode.ts`, `render.ts`, `index.ts`
- Test: `studio/packages/renderer/test/render.int.test.ts`

**Interfaces:**
- Consumes: `Resolved`, `dist/runtime.js`, `findChrome` (Task 1).
- Produces:
  - `launchChrome(): Promise<Browser>`: `puppeteer.launch({ executablePath: findChrome(), headless: true, args: ['--disable-background-networking','--no-first-run'] })`. Preview test dùng lại hàm này.
  - `openPage(resolved, width): Promise<{ frame(i: number): Promise<Buffer>; close(): Promise<void> }>`. Dùng `launchChrome()`, `setContent` với canvas, nạp runtime, gọi `ensureFonts`. Mỗi frame xuất JPEG chất lượng 0.95. Nếu `width` khác chiều rộng khung thì scale như `draw()` trong `render.cjs`.
  - `encodeSegment(frames: AsyncIterable<Buffer>, opts: { fps; out; encoder: 'x264' | 'videotoolbox'; quality: { crf: number } | { bitrate: string } }): Promise<void>`. `h264_videotoolbox` bỏ qua `-crf`, nên với encoder này dùng `-b:v` (mặc định `8M` cho proof).
  - `render(resolved, opts: { out: string; mode: 'proof' | 'final'; range?: [number, number]; workers?: number; replace?: boolean; audio?: string }): Promise<{ out; frames; width; height; seconds }>`. Ở task này chỉ chạy `workers = 1`.
- Quy tắc: proof render nửa kích thước, `crf 20`. Final `crf 15`. Ghi ra `.<name>-<pid>.mp4` cùng thư mục với file đích. ffprobe kiểm tra số frame, kích thước, thời lượng (sai lệch ≤ 0.04 s), đúng hết mới `rename`. File đích đã có mà không có `replace` thì ném lỗi. Gặp lỗi thì xóa file tạm và đóng Chrome. Port logic kiểm tra từ `render.cjs`.

- [ ] **Step 1:** Viết test (timeout 120 s):
  - `renders 2 s proof at 9:16`: aspect 9:16, `range [0,2]`. Kết quả 540x960, 60 frame.
  - `renders same job at 16:9`: 960x540.
  - `fails without vietnamese font`: bỏ file subset vietnamese 600 qua option test, phải ném `Vietnamese font missing`.
  - `refuses to overwrite without replace`
  - `leaves no partial file on failure`: truyền một `Resolved` dựng tay có `meta.fps = 0`, sau đó không còn `.mp4` nào trong thư mục.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS. Ghi thời gian render 10 s video final 1080p vào `spike-notes.md`.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): single-worker renderer`

### Task 9: Render nhiều worker và encoder nhanh

**Files:**
- Modify: `studio/packages/renderer/src/render.ts`, `encode.ts`
- Test: `studio/packages/renderer/test/workers.int.test.ts`

**Interfaces:**
- Produces:
  - `splitRange(a: number, z: number, n: number): [number, number][]`: chia frame `[a, z)` thành n đoạn liên tiếp, độ dài lệch nhau tối đa 1, không có đoạn rỗng.
  - `pickEncoder(mode): 'x264' | 'videotoolbox'`: proof dùng `videotoolbox` nếu `ffmpeg -encoders` có `h264_videotoolbox`, không thì `x264`. Final luôn dùng `x264`.
  - `render(..., { workers })`: mỗi đoạn chạy một `openPage` và một `encodeSegment` riêng, song song. Xong thì ghi danh sách vào file concat. Không có audio: `ffmpeg -f concat -safe 0 -i list.txt -c copy`. Có audio (wav): `ffmpeg -f concat -safe 0 -i list.txt -i <audio> -map 0:v:0 -map 1:a:0 -c:v copy -af apad,atrim=start=<from>:duration=<seconds>,asetpts=PTS-STARTPTS -ar 48000 -c:a aac -b:a 224k -t <seconds>`, port từ `render.cjs`. Container mp4 không nhận PCM, nên không được `-c copy` cho audio. Một worker lỗi thì hủy các worker khác, xóa mọi đoạn, ném lỗi `worker <k>: <message>`. Mặc định `workers = max(1, floor(os.availableParallelism() / 2))`.

- [ ] **Step 1:** Viết test:
  - `splitRange(0, 10, 3)` bằng `[[0,4],[4,7],[7,10]]`, và `splitRange(0, 2, 4)` chỉ có 2 đoạn.
  - `workers=3 output has same frame count and size as workers=1`
  - `seams match single-worker output`: so bản workers=3 với bản workers=1 bằng `ffmpeg -lavfi psnr=stats_file=-`. Mọi frame có PSNR ≥ 40 dB. Một frame lặp cộng một frame mất vẫn đủ 60 frame, nhưng sẽ lộ ra ở đúng chỗ nối dưới dạng PSNR tụt mạnh.
  - `muxes wav audio`: có `audio` thì file ra có stream aac, độ dài khớp video (sai lệch ≤ 0.05 s).
  - `worker failure cleans all segments`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS. Ghi thời gian render 10 s final ở các mức workers 1, 2, 4 và 8 vào `spike-notes.md`.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): parallel render workers`

### Task 10: Bọc template và font tiếng Việt cho template

**Files:**
- Modify: `kit/anim.py`, ở hàm `prepare`
- Create: `kit/fonts/*-vietnamese-*.woff2` theo bảng ở Step 0, `kit/fonts/be-vietnam-pro-vietnamese-{400,600,700,800}-normal.woff2`, `kit/fonts/OFL-bevietnampro.txt`
- Create: `studio/packages/templates/src/schemas.ts`, `run.ts`, `index.ts`, `studio/examples/vi-graph.template.json`
- Test: `kit/test_anim_vi.py`, `studio/packages/templates/test/templates.test.ts`

**Interfaces:**
- Consumes: `TemplateJob` (Task 2).
- Produces:
  - `templateSchemas: Record<'graph' | 'kurzgesagt' | 'minimalistic-graphics' | 'map-route', z.ZodType>`. Trường lấy theo `DEFAULTS` trong `skills/<t>/build.py` và mục "Spec" trong `SKILL.md`. Riêng `kurzgesagt`: `lines` có 1–3 chuỗi, mỗi chuỗi ≤ 32 ký tự; `tag` ≤ 18 ký tự.
  - `runTemplate(job, outDir): Promise<{ out: string; sheet: string }>`: ghi `outDir/<template>.json` rồi chạy `python3 skills/<t>/build.py <spec.json>`.
  - Schema `TemplateJob` (Task 2) được siết lại: `template` chỉ nhận các key của `templateSchemas`, `spec` được validate theo đúng template.

Sửa `kit/anim.py`, tương thích ngược: `prepare()` link thêm các file `*-vietnamese-*.woff2`, rồi chèn ngay trước `</head>` một khối `<style>` gồm các `@font-face` cùng `font-family` với từng font mà template dùng. Mỗi khối có `unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB`. Family có subset vietnamese thì trỏ vào file của chính nó, không có thì trỏ vào Be Vietnam Pro cùng độ đậm gần nhất.

- [ ] **Step 0:** Chạy `grep -ho "font-family:'[^']*'" skills/{graph,kurzgesagt,minimalistic-graphics,map-route}/template.html | sort -u` kèm độ đậm của từng face. Với mỗi family, kiểm tra `@fontsource/<family>` có file `*-vietnamese-*` không (`npm view @fontsource/<family>` hoặc liệt kê `node_modules`). Ghi bảng family → subset hoặc fallback vào `spike-notes.md`.
- [ ] **Step 1:** Viết test Python `kit/test_anim_vi.py` (`python3 -m unittest`): gọi `prepare()` trên cả 4 template vào thư mục tạm. Kiểm tra có `unicode-range: U+0102` cho từng family ở bảng Step 0, khối style nằm trước `</head>`, và mọi file woff2 được tham chiếu đều tồn tại.
- [ ] **Step 2:** Viết test TS:
  - `rejects unknown template "ps2"`
  - `rejects kurzgesagt tag over 18 chars`
  - `runTemplate graph renders mp4` (timeout 180 s): spec có `label: "Người theo dõi"`, kết quả 1080x1920.
- [ ] **Step 3:** Chạy cả hai bộ test, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy lại, kỳ vọng PASS. Mở `*.sheet.jpg` kiểm tra chữ "Người" đủ dấu.
- [ ] **Step 6:** Kiểm tra skill gốc vẫn chạy: `echo '{}' > /tmp/g.json && python3 skills/graph/build.py /tmp/g.json` với spec mặc định tiếng Anh. Expected: `done:`.
- [ ] **Step 7:** Commit (khi được phép): `feat(studio): template jobs with Vietnamese fonts`

### Task 11: CLI

**Files:**
- Create: `studio/packages/cli/src/main.ts`
- Test: `studio/packages/cli/test/cli.int.test.ts`

**Interfaces:**
- Consumes: mọi export ở trên.
- Produces các lệnh (`npm run studio -- <lệnh>`), chỉ dùng `node:util` `parseArgs`:
  - `doctor`: in từng mục kiểm tra. Exit 1 nếu thiếu mục bắt buộc.
  - `validate <job.json>`: parse, kiểm `params` của từng layer bằng schema của component (path dạng `shots.0.layers.1.params.r`), resolve bằng `estimateWords`, chạy `qa` với `boundsOf = (layer, aspect) => getComponent(layer.component).bounds(layer.params, { ...frameSize(aspect), aspect })`. In `OK` kèm warning. Exit 0 nếu hợp lệ (dù có warning), exit 1 nếu không.
  - `preview <job.json> [--port N]`: gọi `startPreview` rồi in URL.
  - `render <job.json> [--proof] [--out f] [--replace] [--workers N] [--from s --to s]`: chọn đường xử lý theo `kind`.
  - `stills <job.json> <t1,t2,...>`: ghi JPEG vào `out/`.
  - `catalog`: in JSON `{ jobSchema, components }`. Phase 3 dùng làm prompt.

- [ ] **Step 1:** Viết test:
  - `validate invalid job exits 1 and prints the cue path`
  - `validate rejects bad component params`: `planet.r = 2` cho exit 1 và in `shots.0.layers.1.params.r`.
  - `catalog prints planet`
  - `render vi-moon --proof --workers 2` ra file mp4.
  - `render vi-graph.template.json` ra file mp4.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS. Chạy toàn bộ `npm test`, kỳ vọng tất cả PASS.
- [ ] **Step 5:** Cập nhật `README.md` và `AGENTS.md` với các lệnh ở trên.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): cli`

---

## Hoàn thành Phase 1 khi

- `npm test` pass toàn bộ trên host.
- `studio preview examples/vi-moon.timeline.json`: sửa file thì player cập nhật trong vòng 1 giây. JSON sai thì hiện overlay lỗi, không crash.
- `studio render` ra MP4 1920x1080. Đổi aspect sang `9:16` thì ra 1080x1920, QA không báo lỗi với example.
- `studio render examples/vi-graph.template.json` ra reel có chữ tiếng Việt đủ dấu.
- `/graph`, `/kurzgesagt` và `/kutzergast` vẫn chạy như skill độc lập.
