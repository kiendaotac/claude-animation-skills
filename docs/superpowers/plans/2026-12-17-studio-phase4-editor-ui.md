# Studio Phase 4: Editor UI, kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Người dùng làm trọn một video từ trình duyệt mà không phải mở file JSON: điền brief, nhờ AI viết kịch bản và storyboard, sửa câu thoại và tham số layer, xem demo, tạo giọng theo từng shot, nghe thử bản mix, render proof rồi render final và tải MP4 về.

**Kiến trúc:** Thêm hai package vào `studio/packages/`, chạy thẳng trên host.
- `server` là ứng dụng Fastify chỉ nghe `127.0.0.1`. Nó đọc và ghi thư mục project (`projects/<id>/`) bằng cách ghi nguyên tử có kiểm tra phiên bản, chạy job qua hàng đợi trong tiến trình, lưu nhật ký job vào `jobs.jsonl`, và đẩy sự kiện (job, file đổi) qua SSE.
- `web` là ứng dụng Vite + React + TypeScript, không dùng thư viện UI nặng. Player trong web nạp đúng bundle `runtime.js` của Phase 1 bằng thẻ `<script>` và gọi `window.studio.drawFrame`, nên hình xem trước giống hệt bản render.
- Mọi hàm nặng (LLM, giọng, mix, render) được truyền vào server qua dependency injection. Nhờ đó test API và test e2e dùng được hàm giả mà không cần biến môi trường đặc biệt.

**Tech Stack:** Node 22.12+, TypeScript 5, zod 4, vitest 3, Fastify 5, `@fastify/static`, Vite 6, React 19, `@testing-library/react` và `jsdom` (chỉ cho test), `puppeteer-core` `25.19.0` với Chrome hệ thống (giống Phase 1).

**Spec:** `docs/superpowers/specs/2026-12-17-studio-design.md` (các mục §1, §5.4, §6, §7, §8, §11). Plan này dựa trên export của Phase 1 tại `docs/superpowers/plans/2026-12-17-studio-phase1-core-render.md`.

## Phụ thuộc

Từ Phase 1 (đã có plan, dùng đúng tên):
- `parseJob(input)`, `jobJsonSchema()`, `words(narration)`, các type `TimelineJob`, `Shot`, `Layer`, `Cue` từ `@studio/schema`.
- `estimateWords`, `resolve(job, timings, audio?)`, `qa(resolved, boundsOf)`, `frameSize`, `safeArea`, các type `Resolved`, `Warning`, `WordTiming`, `Box` từ `@studio/core`.
- `catalog()`, `getComponent(name)` từ `@studio/components`.
- `render(resolved, { out, mode, range?, workers?, replace?, audio? })` từ `@studio/renderer`.
- Bundle `packages/runtime/dist/runtime.js`, gán `window.studio = { drawFrame, ensureFonts, frameSize }`, với `drawFrame(ctx, resolved, t, { showBounds? })`.

Từ Phase 2 và Phase 3. **Đây là giả định**, vì hai plan đó đang được viết song song. Task 1 Step 0 phải đối chiếu lại khi hai plan có file, và sửa bảng `deps` ở Task 4 nếu tên khác:
- Phase 2: `synthProject(projectDir: string, opts?: { shot?: string; force?: boolean }): Promise<void>`, `mixProject(projectDir: string): Promise<string>` (trả đường dẫn `mix.wav`), preset giọng đọc từ `studio.config.json` khóa `voices`.
- Phase 2 (giả định thêm): `projectTimings(projectDir: string): Promise<{ timings: Record<string, WordTiming[]>; audio: Record<string, string> }>` trả mốc từ thật và file wav của các shot đã có giọng. Nếu Phase 2 không export hàm này, Task 2 tự đọc `voice/<shot>-<hash>.words.json` với `hash = sha1(text + preset)` đúng như spec §7.
- Phase 2 (giả định thêm): player phát giọng bằng đồng hồ `AudioContext` theo spec §7. Nếu Phase 2 đã tách module đồng hồ dùng được trong trình duyệt, Task 10 dùng lại module đó thay vì viết mới.
- Phase 3: `runStep(projectDir: string, step: 'script' | 'storyboard', opts?: { provider?: ProviderId }): Promise<void>`, `reviseShot(projectDir: string, shotId: string, instruction: string, opts?: { provider?: ProviderId }): Promise<void>`, lớp lỗi `QuotaError`. Hàm tự ghi `script.json` hoặc `timeline.json`.
- Phase 3 (giả định thêm): khi `opts.provider` được truyền thì router của Phase 3 **không** tự chuyển provider. Phase 4 tự xử lý chuỗi dự phòng (Task 4) để tránh chuyển hai lần.
- Không hàm nào của Phase 2 và Phase 3 nhận `AbortSignal` hay callback tiến độ. Vì vậy với các job đó, hủy là **hủy mềm**: job được đánh dấu `cancelled`, kết quả về sau bị bỏ qua và không phát sự kiện thành công. Tiến độ hiện dạng không xác định.
- Schema `brief.json` và `script.json` chưa có ở đâu. Phase 4 định nghĩa `BriefSchema` và `ScriptSchema` trong `@studio/schema` (Task 1). Nếu Phase 3 đã định nghĩa trước thì Phase 4 dùng bản của Phase 3 và bỏ bản của mình.

## Global Constraints

- Chạy trên host, không dùng Docker. Lệnh chuẩn: `cd studio && npm install`, `npm test`, `npm run studio -- ui`.
- Server chỉ `listen({ host: '127.0.0.1' })`. Mọi request có header `Host` khác `127.0.0.1:<port>` hoặc `localhost:<port>` bị trả 421. Request ghi (POST, PUT, DELETE) có `Origin` khác origin của chính server bị trả 403. Lý do: server có thể chạy `claude`, `codex` và TTS, nên một trang web lạ không được phép gọi vào.
- Id project và id shot khớp `/^[a-z0-9-]{1,40}$/`. Route tải file chỉ phục vụ file nằm trong `voice/`, `out/` hoặc đúng file `mix.wav` của project, sau khi `path.resolve` vẫn nằm trong thư mục project.
- Thư mục project mặc định là `studio/projects/`, cấu hình là `studio/studio.config.json`. Cả hai đổi được bằng `--projects` và `--config`. Không commit `projects/`, `studio.config.json`, file giọng.
- Mọi lần ghi file project đều nguyên tử: ghi `.<name>-<pid>-<rand>.tmp` cùng thư mục, `fsync`, rồi `rename`. Validate trước khi ghi. Lỗi trả về dạng `{ errors: { path: string; message: string }[] }`, path nối bằng dấu chấm như Phase 1.
- Phiên bản file là `sha1(bytes)` 12 ký tự hex, trả trong header `ETag`. `PUT` bắt buộc có `If-Match`. Sai phiên bản thì trả 409 kèm `{ current: { data, version } }`.
- Hàng đợi job: làn `render` tối đa 1 job (gồm `render-proof`, `render-final`, `mix`), làn `llm` tối đa 2 job, làn `voice` tối đa 1 job. Trong một project chỉ có 1 job ghi `timeline.json` (`storyboard`, `revise`) chạy tại một thời điểm.
- Provider: `ProviderId = 'claude-code' | 'codex' | 'local'`. Chuỗi dự phòng mặc định `['claude-code', 'codex', 'local']`.
- Chữ trên UI là tiếng Việt. Không thêm thư viện component UI (không MUI, Ant, Chakra). Cho phép React, React DOM và CSS thuần.
- Các bước commit chỉ thực hiện khi người dùng cho phép rõ ràng. Message dạng `feat(studio): ...`, không có dòng attribution.

## Review Focus

1. **Hai tab cùng sửa một project.** Tab B lưu sau tab A trên phiên bản cũ thì nhận 409, không ghi đè. UI hiện thanh báo "File đã đổi ở nơi khác" với hai nút "Tải bản mới" và "Ghi đè bằng bản của tôi" (ghi lại với `If-Match` mới). Một LLM agent sửa `timeline.json` từ bên ngoài cũng làm tab nhận sự kiện `file-changed`. (Task 1, Task 2, Task 11)
2. **Người dùng sửa timeline trong lúc render đang chạy.** Job render chụp `resolved` lúc bắt đầu và truyền bản chụp đó cho `render()`. Sửa sau đó không làm đổi video đang xuất, và job hiện nhãn "render từ phiên bản `<version>`". (Task 4)
3. **Mất kết nối SSE (ngủ máy, restart server).** `EventSource` tự nối lại. Server gửi snapshot đầy đủ (danh sách job và phiên bản các file) ngay khi kết nối, nên UI không bỏ lỡ sự kiện nào. Server restart thì job đang `queued` hoặc `running` trong `jobs.jsonl` được đánh dấu `interrupted`. (Task 2, Task 3)
4. **JSON Schema có `anyOf`/`oneOf`, `enum` lạ, `const`, nullable, `$ref` hoặc `{}`.** Form không bao giờ ném lỗi. Nút nào không hỗ trợ thì hiện ô JSON thô cho riêng trường đó, kèm lỗi parse tại chỗ. (Task 8)
5. **Đóng trình duyệt giữa job.** Job chạy tiếp trong server. Mở lại thì danh sách job lấy từ `jobs.jsonl` hiện đúng trạng thái và link tải file. (Task 3, Task 12)

---

## Cấu trúc file

```
studio/packages/schema/src/project.ts            BriefSchema, ScriptSchema (Task 1)
studio/packages/core/src/state.ts                projectState(), dùng chung cho CLI và server (Task 2)
studio/packages/core/src/narration.ts            applyNarrationEdit(), remap cue (Task 7)
studio/packages/renderer/src/render.ts           thêm onProgress, signal (Task 4)
studio/packages/server/src/
  app.ts            createApp(opts), guard Host/Origin, route tĩnh
  store.ts          đọc/ghi nguyên tử, version, list/tạo project, history
  routes/projects.ts, routes/files.ts, routes/jobs.ts, routes/events.ts
  events.ts         bus sự kiện theo project, watcher thư mục
  queue.ts          hàng đợi theo làn, jobs.jsonl
  runners.ts        job type → hàm Phase 1/2/3, chuỗi dự phòng provider
  config.ts         đọc studio.config.json (tên preset giọng)
studio/packages/web/
  index.html, vite.config.ts, src/main.tsx, src/App.tsx, src/styles.css
  src/api.ts, src/useEvents.ts, src/router.ts
  src/pages/{ProjectList,BriefPage,ScriptPage,StoryboardPage}.tsx
  src/components/{SchemaForm,CuePicker,ShotList,Player,JobPanel,ConflictBar}.tsx
  src/player/clock.ts, src/store/history.ts
studio/packages/cli/src/main.ts                  thêm lệnh `ui` (Task 12)
studio/packages/e2e/test/studio.e2e.test.ts      (Task 12)
```

---

### Task 1: Server khung và kho project

**Files:**
- Create: `studio/packages/schema/src/project.ts`, `studio/packages/server/package.json`, `src/app.ts`, `src/store.ts`, `src/config.ts`, `src/routes/projects.ts`, `src/routes/files.ts`
- Modify: `studio/packages/schema/src/index.ts` (export thêm)
- Test: `studio/packages/server/test/store.test.ts`, `studio/packages/server/test/projects.api.test.ts`

**Interfaces:**
- Consumes: `parseJob`, `TimelineJob` (Phase 1 Task 2).
- Produces:
  - `BriefSchema`: `{ version: 1; topic: string 1..300; notes?: string ≤2000; targetSeconds: 5..600; aspect: '16:9'|'9:16'|'1:1'; style: 'nebula'|'paper'; voicePreset: string; providers: { script: ProviderId; storyboard: ProviderId; revise: ProviderId }; autoFallback: boolean; fallbackChain: ProviderId[] (mặc định chuỗi chuẩn) }`.
  - `ScriptSchema`: `{ version: 1; shots: { id: /^[a-z0-9-]{1,40}$/; narration: string ≤400; claims: { text: string ≤300; status: 'unchecked'|'ok'|'wrong'; note?: string }[] }[] 1..60 }`, id không trùng. Chuỗi chuẩn hóa NFC như Phase 1.
  - `type Versioned<T> = { data: T; version: string }`, `type ErrorItem = { path: string; message: string }`.
  - `createStore(projectsDir: string)` trả `{ list(): Promise<ProjectSummary[]>; create(id: string, brief: Brief): Promise<void>; read(id, file: 'brief'|'script'|'timeline'): Promise<Versioned<unknown> | null>; write(id, file, data: unknown, ifMatch: string | null): Promise<{ version: string } | { conflict: Versioned<unknown> } | { errors: ErrorItem[] }> }`.
  - `ProjectSummary = { id; title; updatedAt: string; hasScript; hasTimeline; voicedShots: number; outputs: string[] }`.
  - `createApp(opts: { projectsDir: string; configPath: string; webDist?: string; deps: Deps }): FastifyInstance`. `Deps` định nghĩa ở Task 4; Task 1 chỉ cần kiểu rỗng.
  - Route: `GET /api/health`, `GET /api/catalog` (trả `{ jobSchema: jobJsonSchema(), components: catalog() }`), `GET /api/config` (trả `{ voicePresets: string[]; providers: ProviderId[] }`, không trả lệnh hay URL của preset), `GET /api/projects`, `POST /api/projects {id, brief}` (201, trùng id thì 409), `GET|PUT /api/projects/:id/{brief|script|timeline}`, `GET /api/projects/:id/files/*`. Khi `webDist` có thì phục vụ tĩnh ở `/`.
  - `write` cho `timeline` dùng `parseJob`, cho `brief` và `script` dùng schema của file. `ifMatch = null` chỉ hợp lệ khi file chưa tồn tại.

- [ ] **Step 0:** Đọc plan Phase 2 và Phase 3 nếu đã có file. So các tên ở mục "Phụ thuộc" và các schema brief, script. Ghi chỗ khác biệt vào đầu file plan này trước khi làm tiếp.
- [ ] **Step 1:** Viết test `store.test.ts`:
  - `atomic write leaves no tmp file`: sau `write`, thư mục project không còn file `.tmp`.
  - `rejects invalid timeline with dotted path`: timeline có `cue: {word: 99}` trả `errors[0].path === 'shots.0.layers.1.enter.cue.word'` và file trên đĩa không đổi.
  - `version mismatch returns conflict`: ghi với `ifMatch` cũ trả `conflict.version` bằng phiên bản hiện tại.
  - `create rejects id "../x"` và `create rejects duplicate id`.
  - `list returns voicedShots and outputs`.
- [ ] **Step 2:** Viết test `projects.api.test.ts` bằng `app.inject`:
  - `PUT without If-Match on existing file returns 428`.
  - `PUT with stale If-Match returns 409 and current data`.
  - `GET returns ETag equal to version`.
  - `files route refuses ../brief.json and absolute paths` (404).
  - `files route serves out/proof.mp4 with Content-Disposition attachment`.
  - `rejects foreign Host with 421` và `rejects POST with foreign Origin with 403`.
  - `config hides preset commands`: body không chứa chuỗi `cmd` hay `url`.
- [ ] **Step 3:** Chạy `cd studio && npx vitest run packages/server`. Expected: FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy lại. Expected: PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): server skeleton and project store`

### Task 2: Trạng thái project dùng chung và kênh SSE

**Files:**
- Create: `studio/packages/core/src/state.ts`, `studio/packages/server/src/events.ts`, `src/routes/events.ts`
- Modify: `studio/packages/cli/src/main.ts` (lệnh `validate` gọi `projectState` thay cho code viết tại chỗ), `studio/packages/core/src/index.ts`
- Test: `studio/packages/core/test/state.test.ts`, `studio/packages/server/test/events.int.test.ts`

**Interfaces:**
- Consumes: `parseJob`, `estimateWords`, `resolve`, `qa`, `getComponent`, `frameSize` (Phase 1); `projectTimings` (Phase 2, giả định).
- Produces:
  - `validateJob(input: unknown): { ok: true; job: TimelineJob } | { ok: false; errors: ErrorItem[] }`: `parseJob` rồi kiểm `params` từng layer bằng schema của component, path dạng `shots.0.layers.1.params.r`. Đây là logic Phase 1 Task 11 viết trong CLI, nay chuyển về `core`.
  - `stateOf(job: TimelineJob, timings?: Record<string, WordTiming[]>, audio?: Record<string, string>): { resolved: Resolved; warnings: Warning[] }`: shot nào không có mốc thật thì dùng `estimateWords`, rồi `resolve`, rồi `qa` với `boundsOf` như Phase 1 Task 11.
  - `projectState(dir: string): Promise<{ ok: true; resolved: Resolved; warnings: Warning[]; version: string; voiced: string[] } | { ok: false; errors: ErrorItem[]; version: string }>`.
  - Route `GET /api/projects/:id/state` trả `projectState`.
  - `createEventBus()`: `{ publish(projectId, ev: StudioEvent): void; subscribe(projectId, fn): () => void }`. `StudioEvent = { type: 'snapshot'; jobs: JobRecord[]; versions: Record<string, string> } | { type: 'file-changed'; file: 'brief'|'script'|'timeline'|'voice'|'mix'|'out'; version?: string } | { type: 'job'; job: JobRecord }`.
  - `watchProject(dir, onChange)`: **watch thư mục project và `voice/`, `out/`**, lọc theo tên file, debounce 150 ms, bỏ qua file `.tmp`. Giống bài học macOS ở Phase 1 Task 7.
  - Route `GET /api/projects/:id/events` (SSE): gửi `snapshot` ngay khi kết nối, sau đó gửi các sự kiện; mỗi 15 s gửi dòng chú thích `: ping`; khi client đóng thì hủy subscribe và, nếu không còn ai nghe, đóng watcher.

- [ ] **Step 1:** Viết test `state.test.ts`:
  - `projectState ok for vi-moon`: copy `examples/vi-moon.timeline.json` vào thư mục tạm, `ok === true`, `resolved.duration > 0`.
  - `projectState reports params path`: `planet.r = 2` trả path `shots.0.layers.1.params.r`.
  - `uses real timings for voiced shots only`: truyền mốc thật cho shot đầu, shot hai vẫn dùng ước lượng.
  - `cli validate still prints params path` (chạy lại test Phase 1 `cli.int.test.ts`, phải vẫn PASS).
- [ ] **Step 2:** Viết test `events.int.test.ts`. SSE không bao giờ kết thúc, nên test dùng `app.listen({ port: 0, host: '127.0.0.1' })` và `fetch` đọc stream, không dùng `inject`:
  - `first event is snapshot`.
  - `atomic rename by external tool emits file-changed`: ghi `timeline.json.tmp` rồi `rename`, 3 lần liên tiếp, nhận đủ 3 sự kiện trong 2 s.
  - `ignores tmp files`.
  - `closing client removes watcher`: sau khi hủy fetch, số subscriber của project bằng 0.
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): shared project state and SSE events`

### Task 3: Hàng đợi job, `jobs.jsonl` và hủy job

**Files:**
- Create: `studio/packages/server/src/queue.ts`
- Test: `studio/packages/server/test/queue.test.ts`

**Interfaces:**
- Produces:
  - `type JobType = 'script' | 'storyboard' | 'revise' | 'voice' | 'mix' | 'render-proof' | 'render-final'`.
  - `type JobRecord = { id: string; project: string; type: JobType; params: Record<string, unknown>; status: 'queued'|'running'|'done'|'failed'|'cancelled'|'interrupted'; progress: number | null; createdAt; startedAt?; endedAt?; error?: { code: 'quota'|'transport'|'invalid'|'cancelled'|'internal'; message: string }; result?: { file?: string; provider?: string; attempts?: { provider: string; error?: string }[]; fromVersion?: string } }`.
  - `type JobContext = { signal: AbortSignal; progress(p: number): void; log(msg: string): void }`.
  - `createQueue(opts: { projectsDir; bus; run: (job: JobRecord, ctx: JobContext) => Promise<JobRecord['result']>; limits?: { render: number; llm: number; voice: number } })` trả `{ submit(project, type, params): Promise<JobRecord>; cancel(jobId): Promise<JobRecord>; list(project): JobRecord[]; recover(): Promise<void> }`.
  - Làn: `render-proof`, `render-final`, `mix` → `render` (1); `script`, `storyboard`, `revise` → `llm` (2); `voice` → `voice` (1). Trong một project, `storyboard` và `revise` không chạy song song với nhau; job sau đợi trong hàng.
  - Mỗi lần đổi trạng thái thì append một dòng JSON `{ ...JobRecord, ts }` vào `projects/<id>/jobs.jsonl` và `bus.publish`. Đọc lại bằng cách fold các dòng theo `id`, dòng cuối thắng. Dòng hỏng (ghi dở do tắt máy) bị bỏ qua.
  - `recover()` chạy lúc khởi động: job `queued` hoặc `running` thành `interrupted`.
  - `cancel`: job `queued` bị bỏ khỏi hàng; job `running` bị `abort()` signal và được đánh dấu `cancelled` ngay. Nếu hàm chạy sau đó vẫn trả kết quả thì kết quả bị bỏ qua (hủy mềm).
  - Tiến độ được gửi qua bus tối đa 4 lần mỗi giây, nhưng chỉ ghi `jobs.jsonl` khi đổi trạng thái.
  - Route (thêm vào `routes/jobs.ts` ở Task 4): `POST /api/projects/:id/jobs`, `GET /api/projects/:id/jobs`, `DELETE /api/jobs/:jobId`.

- [ ] **Step 1:** Viết test với hàm `run` giả (promise điều khiển bằng tay):
  - `only one render job runs at a time`: gửi 2 job `render-proof`, job thứ hai ở `queued` tới khi job đầu xong.
  - `two llm jobs run in parallel, third waits`.
  - `storyboard and revise on same project are serialized`, nhưng `revise` ở hai project khác nhau chạy song song.
  - `jobs.jsonl fold returns latest status`.
  - `recover marks running as interrupted`: ghi tay một dòng `running`, gọi `recover()`, `list()` trả `interrupted`.
  - `truncated last line is ignored`.
  - `cancel running job aborts signal and ignores late result`: sau `cancel`, `run` resolve kết quả nhưng trạng thái vẫn `cancelled`.
  - `cancel queued job never runs`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): in-process job queue with jsonl log`

### Task 4: Nối job với Phase 1/2/3, tiến độ và hủy render

**Files:**
- Create: `studio/packages/server/src/runners.ts`, `src/routes/jobs.ts`
- Modify: `studio/packages/renderer/src/render.ts` (thêm `onProgress`, `signal`, tương thích ngược)
- Test: `studio/packages/renderer/test/abort.int.test.ts`, `studio/packages/server/test/runners.test.ts`, `studio/packages/server/test/jobs.api.test.ts`

**Interfaces:**
- Consumes: `render` (Phase 1), `projectState` (Task 2), `createQueue` (Task 3), các hàm Phase 2/3 (giả định).
- Produces:
  - `render(resolved, { ...optsPhase1, onProgress?: (done: number, total: number) => void; signal?: AbortSignal })`. Abort thì dừng mọi worker, đóng Chrome, xóa đoạn tạm và file tạm, rồi ném `AbortError`.
  - `type Deps = { runStep; reviseShot; synthProject; mixProject; render; isQuotaError(e: unknown): boolean }`. Mặc định lấy từ các package thật. Test truyền hàm giả.
  - `makeRunner(deps, projectsDir): (job, ctx) => Promise<JobRecord['result']>` theo bảng:
    - `script` / `storyboard`: `params: { provider?: ProviderId }`. Provider mặc định lấy từ `brief.providers`. Nếu `brief.autoFallback` bật và lỗi là quota thì thử provider kế tiếp trong `brief.fallbackChain`, mỗi lần thử ghi vào `result.attempts`. Hết chuỗi thì job `failed` với `error.code = 'quota'`.
    - `revise`: `params: { shot: string; instruction: string ≤1000; provider? }`, cùng quy tắc dự phòng.
    - `voice`: `params: { shot?: string; force?: boolean }` gọi `synthProject`.
    - `mix`: gọi `mixProject`, `result.file = 'mix.wav'`.
    - `render-proof`: chụp `projectState` lúc bắt đầu. Nếu `ok === false` thì job `failed` với `code 'invalid'` và danh sách lỗi. Gọi `render(snapshot.resolved, { out: 'out/proof.mp4', mode: 'proof', replace: true, audio: mix.wav nếu có và mới hơn timeline })`. `result.fromVersion = snapshot.version`.
    - `render-final`: chạy `mixProject` trước nếu có giọng, rồi `render` với `out: 'out/final.mp4'`, `mode: 'final'`, `replace: true`. File final cũ được giữ lại tới khi file mới qua bước kiểm ffprobe của Phase 1 (Phase 1 đã rename nguyên tử).
  - `POST /api/projects/:id/jobs` validate `type` và `params` bằng zod, trả 202 kèm `JobRecord`.

- [ ] **Step 1:** Viết test `abort.int.test.ts` (timeout 120 s): `aborting mid-render leaves no mp4 and closes chrome`: abort khi `onProgress` báo `done ≥ 10`, sau đó thư mục đích không có file `.mp4` nào và không còn tiến trình Chrome con. Thêm `onProgress reaches total`.
- [ ] **Step 2:** Viết test `runners.test.ts` với deps giả:
  - `falls back to next provider on quota when autoFallback`: provider đầu ném lỗi quota, provider hai thành công, `result.provider === 'codex'`, `attempts.length === 2`.
  - `does not fall back when autoFallback is false`: job `failed`, `error.code === 'quota'`.
  - `render uses snapshot taken at start`: trong lúc `render` giả đang chạy, ghi `timeline.json` mới; đối số `resolved` mà `render` nhận vẫn là bản cũ, `fromVersion` bằng phiên bản cũ.
  - `render refuses invalid project with errors`.
  - `render-final mixes first when voice exists`: thứ tự gọi là `mixProject` rồi `render`, `audio` trỏ vào `mix.wav`.
- [ ] **Step 3:** Viết test `jobs.api.test.ts`: `POST revise without instruction returns 400 with path instruction`, `DELETE cancels`, `unknown job type returns 400`.
- [ ] **Step 4:** Chạy, kỳ vọng FAIL.
- [ ] **Step 5:** Cài đặt.
- [ ] **Step 6:** Chạy, kỳ vọng PASS. Chạy lại toàn bộ test renderer của Phase 1, kỳ vọng PASS.
- [ ] **Step 7:** Commit (khi được phép): `feat(studio): job runners, render progress and abort`

### Task 5: Web khung, client API, danh sách project

**Files:**
- Create: `studio/packages/web/package.json`, `index.html`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/styles.css`, `src/api.ts`, `src/useEvents.ts`, `src/router.ts`, `src/pages/ProjectList.tsx`
- Test: `studio/packages/web/test/api.test.ts`, `studio/packages/web/test/ProjectList.test.tsx`

**Interfaces:**
- Consumes: các route của Task 1 đến Task 4.
- Produces:
  - `vite.config.ts`: dev server `127.0.0.1:5173`, proxy `/api` và `/runtime.js` sang server. `build.outDir = 'dist'`.
  - `api.get<T>(path): Promise<Versioned<T>>`, `api.put<T>(path, data, version): Promise<{ ok: true; version } | { ok: false; conflict: Versioned<T> } | { ok: false; errors: ErrorItem[] }>`, `api.post`, `api.del`. Lỗi mạng ném `ApiError { status; message }`.
  - `useEvents(projectId, onEvent)`: bọc `EventSource`, trả `{ connected: boolean }`. Khi mất kết nối thì `connected = false`; khi nối lại thì nhận `snapshot`.
  - `router.ts`: router bằng hash, các route `#/`, `#/p/:id/brief`, `#/p/:id/script`, `#/p/:id/storyboard`.
  - `ProjectList`: bảng project (tiêu đề, cập nhật lúc, số shot có giọng, link tải output), nút "Project mới" mở `BriefPage` ở chế độ tạo.
- Test UI dùng `// @vitest-environment jsdom` ở đầu file và `@testing-library/react`.

- [ ] **Step 1:** Viết test:
  - `put returns conflict on 409` (giả `fetch`).
  - `put sends If-Match header`.
  - `useEvents marks disconnected on error and reconnected on snapshot` (giả `EventSource`).
  - `ProjectList renders projects and download links`.
- [ ] **Step 2:** Chạy `npx vitest run packages/web`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS. Chạy `npm run build -w web`, kỳ vọng có `packages/web/dist/index.html`.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): web skeleton and project list`

### Task 6: Form brief

**Files:**
- Create: `studio/packages/web/src/pages/BriefPage.tsx`
- Test: `studio/packages/web/test/BriefPage.test.tsx`

**Interfaces:**
- Consumes: `BriefSchema` (Task 1), `GET /api/config`.
- Produces: form gồm chủ đề, ghi chú, thời lượng (giây), aspect, style, preset giọng (select từ `voicePresets`), provider cho từng bước `script`/`storyboard`/`revise` (select từ `providers`), công tắc "Tự chuyển model khi hết quota", và chuỗi dự phòng (danh sách kéo lên/xuống bằng nút ▲▼). Nút "Lưu", "Lưu và viết kịch bản" (lưu rồi gửi job `script`).
  - Khi đổi `aspect` mà `timeline.json` đã có thì hiện cảnh báo "Đổi khung hình cần chạy lại storyboard" kèm nút gửi job `storyboard` (spec §3 nguyên tắc 6).
  - Lỗi validate hiện ngay dưới trường có path tương ứng.

- [ ] **Step 1:** Viết test:
  - `creates project with chosen providers`: chọn `local` cho `storyboard`, body POST có `providers.storyboard === 'local'`.
  - `shows field error from server path targetSeconds`.
  - `aspect change with existing timeline offers storyboard rerun`.
  - `fallback chain reorders with arrow buttons`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): brief form`

### Task 7: Trình sửa kịch bản và quy tắc đồng bộ câu thoại

**Files:**
- Create: `studio/packages/core/src/narration.ts`, `studio/packages/web/src/pages/ScriptPage.tsx`
- Test: `studio/packages/core/test/narration.test.ts`, `studio/packages/web/test/ScriptPage.test.tsx`

**Quy tắc sở hữu câu thoại:** trước khi có `timeline.json`, `script.json` là nguồn duy nhất. Sau khi có `timeline.json`, **câu thoại của timeline là nguồn chính**: sửa câu ở trang kịch bản hoặc trang storyboard đều đi qua `applyNarrationEdit`, ghi vào `timeline.json`, đồng thời cập nhật `narration` cùng `id` trong `script.json` để hai file không lệch. Thêm, xóa, đổi thứ tự shot sau khi có timeline cũng được áp vào cả hai file. Shot mới thêm vào timeline có một layer `background` mặc định lấy từ `example` của catalog.

**Interfaces:**
- Consumes: `words()` (Phase 1 Task 2), `TimelineJob`.
- Produces:
  - `applyNarrationEdit(job: TimelineJob, shotId: string, narration: string): { job: TimelineJob; moved: { path: string; from: number; to: number }[] }`. Mọi `cue.word` (trong `layers[].enter`, `layers[].exit`, `sfx[]`) lớn hơn hoặc bằng số từ mới bị kẹp về `max(0, số từ − 1)`, và được liệt kê trong `moved`. Narration rỗng thì cue `word` đổi thành `{ at: 0 }`. Hàm thuần, không đọc đĩa.
  - `ScriptPage`: mỗi shot là một khối có ô sửa câu, bộ đếm ký tự (giới hạn 400), nút thêm shot phía dưới, xóa shot, ▲▼ đổi thứ tự, và danh sách claims với trạng thái `unchecked`/`ok`/`wrong` (chọn được) kèm ghi chú. Claim `unchecked` hoặc `wrong` có nhãn màu "cần kiểm chứng". Khi `moved` khác rỗng thì hiện thông báo "Đã dời N mốc cue vì câu ngắn lại" với link sang storyboard của shot đó. Nút "Viết lại kịch bản bằng AI" gửi job `script`, nút "Tạo storyboard" gửi job `storyboard`.

- [ ] **Step 1:** Viết test `narration.test.ts`:
  - `clamps cue word beyond new length`: narration 6 từ, cue `{word:5}`, sửa còn 3 từ, cue thành `{word:2}`, `moved[0].path === 'shots.0.layers.1.enter.cue.word'`.
  - `keeps cues within range untouched`.
  - `empty narration turns word cues into at 0`.
  - `result passes parseJob`.
- [ ] **Step 2:** Viết test `ScriptPage.test.tsx`: `editing a sentence saves timeline and script with If-Match`, `shows moved-cue notice`, `reorders shots`, `marks unchecked claims`.
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): script editor and narration sync`

### Task 8: Form sinh từ JSON Schema

**Files:**
- Create: `studio/packages/web/src/components/SchemaForm.tsx`
- Test: `studio/packages/web/test/SchemaForm.test.tsx`, fixture `studio/packages/web/test/fixtures/catalog.json` (lưu từ `npm run studio -- catalog`)

**Interfaces:**
- Produces: `SchemaForm(props: { schema: object; value: unknown; onChange(v: unknown): void; errors?: ErrorItem[]; pathPrefix: string })`.
  - Bảng ánh xạ: `string` có `enum` → select; `string` có `pattern` màu hex hoặc tên trường `color` → ô chọn màu kèm ô chữ; `string` → ô chữ có `maxLength`; `number`/`integer` có `minimum` và `maximum` → thanh trượt kèm ô số (bước 0.01 cho khoảng 0..1, bước 1 cho integer); `boolean` → checkbox; `object` → nhóm trường lồng; `array` của kiểu nguyên thủy → danh sách thêm/xóa; `anyOf`/`oneOf` toàn `const` → select; `type: [X, 'null']` hoặc `anyOf` có `{type:'null'}` → trường X kèm checkbox "bỏ trống"; `default` được dùng khi giá trị thiếu.
  - Nút nào không thuộc bảng trên (`$ref`, `{}`, `anyOf` gồm object khác nhau, `allOf`, `not`) → ô JSON thô cho riêng trường đó. Parse lỗi thì hiện lỗi tại chỗ và **không** gọi `onChange`.
  - Lỗi trong `errors` có path bắt đầu bằng `pathPrefix` hiện dưới đúng trường.

- [ ] **Step 1:** Viết test:
  - `renders every component in real catalog without throwing`: lặp qua `catalog.json`, render với `example`, không ném lỗi.
  - `planet r renders slider with min 0 max 1`.
  - `enum renders select`, `const union renders select`.
  - `nullable field toggles to null`.
  - `unknown node falls back to raw json`: schema `{ anyOf: [{type:'object'}, {type:'array'}] }` hiện textarea.
  - `invalid raw json shows error and does not call onChange`.
  - `empty schema {} falls back to raw json`.
  - `shows server error under params.r`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): JSON Schema driven form`

### Task 9: Storyboard và chọn cue bằng click từ

**Files:**
- Create: `studio/packages/web/src/pages/StoryboardPage.tsx`, `src/components/ShotList.tsx`, `src/components/CuePicker.tsx`
- Test: `studio/packages/web/test/CuePicker.test.tsx`, `studio/packages/web/test/StoryboardPage.test.tsx`

**Interfaces:**
- Consumes: `words()` từ `@studio/schema` (**bắt buộc**, không tự tách từ lần nữa), `SchemaForm` (Task 8), `applyNarrationEdit` (Task 7), `GET /api/catalog` (Task 1).
- Produces:
  - `CuePicker(props: { narration: string; value: Cue | undefined; onChange(c: Cue): void })`: hiện từng từ của `words(narration)` thành nút; bấm từ thứ i gọi `onChange({ word: i })`; từ đang chọn được tô sáng. Bên dưới có thanh trượt "theo tỉ lệ shot" gọi `onChange({ at: f })` với f làm tròn 2 chữ số.
  - `ShotList`: danh sách shot bên trái (id, câu đầu rút gọn, chấm đỏ nếu shot có warning QA, chấm cam nếu shot chưa có giọng hoặc giọng cũ hơn câu thoại). Bấm shot thì player nhảy tới `start` của shot.
  - `StoryboardPage`: cột trái `ShotList`; giữa là `Player` (Task 10); cột phải là chi tiết shot: ô câu thoại (đi qua `applyNarrationEdit`), camera, transition, captions, danh sách layer (thêm từ catalog, xóa, ▲▼, chọn component), `SchemaForm` cho `params`, `CuePicker` cho `enter.cue` và `exit.cue`, danh sách `sfx` với `CuePicker`. Nút "Tạo lại giọng shot này" (job `voice` với `shot`, `force: true`) và ô "Nhờ AI sửa shot" (textarea chỉ dẫn + nút, gửi job `revise`).
  - Mọi thay đổi đi qua store lịch sử của Task 11, lưu tự động sau 800 ms không gõ.

- [ ] **Step 1:** Viết test `CuePicker.test.tsx`:
  - `click third word emits word 2`.
  - `indices match words() with multiple spaces`: narration `"Mặt  Trăng   xa"` có 3 nút, bấm "xa" cho `{word:2}`.
  - `NFD narration indexes like NFC`.
  - `slider emits at rounded to 2 decimals`.
  - `highlights current cue`.
- [ ] **Step 2:** Viết test `StoryboardPage.test.tsx`: `changing planet r updates timeline params`, `revise button posts instruction`, `regenerate voice posts shot and force`, `shot with warning shows red dot`.
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): storyboard editor and word cue picker`

### Task 10: Player nhúng dùng chung runtime

**Files:**
- Create: `studio/packages/web/src/components/Player.tsx`, `src/player/clock.ts`
- Modify: `studio/packages/server/src/app.ts` (route `GET /runtime.js` trả `packages/runtime/dist/runtime.js`)
- Test: `studio/packages/web/test/clock.test.ts`, `studio/packages/web/test/Player.test.tsx`

**Interfaces:**
- Consumes: `window.studio.drawFrame(ctx, resolved, t, { showBounds })`, `window.studio.ensureFonts()`, `GET /api/projects/:id/state`, file wav qua route files.
- Produces:
  - Player nạp `/runtime.js` bằng thẻ `<script>` một lần, **không** import mã runtime vào bundle Vite, để giữ nguyên tắc một runtime (spec §3 nguyên tắc 3).
  - `type Clock = { now(): number; play(from: number): void; pause(): void; seek(t: number): void; playing: boolean; dispose(): void }`.
  - `createRafClock(): Clock` dùng khi chưa có giọng. `createAudioClock(ctx: AudioContext, clips: { at: number; buffer: AudioBuffer }[]): Clock`: `now()` đọc `ctx.currentTime`; `play(from)` lên lịch mỗi clip bằng `AudioBufferSourceNode.start(when, offset)` theo `at` của clip; `seek` dừng mọi source rồi lên lịch lại (spec §7). Clip có thể là từng file giọng theo shot hoặc một clip `mix.wav` ở `at = 0` khi bấm "Nghe thử bản mix". Phần này cần đối chiếu với Phase 2; nếu Phase 2 đã có module đồng hồ thì dùng module đó.
  - `Player(props: { projectId: string; resolved: Resolved; warnings: Warning[]; audio: 'none' | 'voice' | 'mix'; seekTo?: number })`: canvas theo `frameSize(aspect)` co vừa khung, nút play/pause, thanh tua, phím mũi tên bước 1 frame, công tắc hộp bao, danh sách warning (bấm thì nhảy tới shot). Khi `resolved` mới tới, player giữ `t` hiện tại (kẹp vào `duration`) và vẽ lại ngay. Khi state lỗi, player giữ `resolved` hợp lệ gần nhất và hiện overlay `path: message` như Phase 1 Task 7. Phần tử gốc của player có thuộc tính `data-duration` bằng `resolved.duration` (test e2e đọc thuộc tính này).

- [ ] **Step 1:** Viết test `clock.test.ts` với `AudioContext` giả:
  - `audio clock now follows currentTime`.
  - `play from 3.0 schedules clip at 2.0 with offset 1.0 and clip at 5.0 with delay 2.0`.
  - `seek stops previous sources`: số source đang chạy sau `seek` bằng số clip cần phát, không cộng dồn.
- [ ] **Step 2:** Viết test `Player.test.tsx` với `window.studio` giả: `calls drawFrame with showBounds when toggled`, `keeps last good resolved on error state`, `warning click seeks to shot start`.
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): embedded player with audio clock`

### Task 11: Undo/redo, snapshot lịch sử và xử lý xung đột

**Files:**
- Create: `studio/packages/web/src/store/history.ts`, `src/components/ConflictBar.tsx`
- Modify: `studio/packages/server/src/store.ts` (snapshot khi ghi timeline), `src/routes/projects.ts` (route lịch sử)
- Test: `studio/packages/web/test/history.test.ts`, `studio/packages/server/test/history.api.test.ts`

**Interfaces:**
- Produces:
  - `createHistory<T>(initial: T, opts?: { limit?: number })` (mặc định `limit = 100`) trả `{ present: T; set(next: T, opts?: { coalesceKey?: string }): void; undo(): void; redo(): void; canUndo; canRedo; reset(base: T): void }`. Các lần `set` liên tiếp có cùng `coalesceKey` trong 800 ms gộp thành một bước (gõ chữ không tạo trăm bước undo). `reset` xóa lịch sử, dùng khi tải bản mới từ server.
  - Phím `Cmd/Ctrl+Z` và `Cmd/Ctrl+Shift+Z` trên trang storyboard và kịch bản, trừ khi con trỏ đang trong ô nhập chữ (để ô chữ tự undo).
  - Server: mỗi lần ghi `timeline.json` thành công thì copy bản **trước đó** vào `projects/<id>/history/timeline-<ISO có mili giây>.json`, giữ 50 bản mới nhất. Route `GET /api/projects/:id/history` (danh sách) và `POST /api/projects/:id/history/:name/restore` (ghi lại như một lần lưu thường, có `If-Match`).
  - `ConflictBar`: hiện khi lưu nhận 409 hoặc khi nhận `file-changed` mà store đang có thay đổi chưa lưu. Nút "Tải bản mới" gọi `reset` với dữ liệu server; nút "Ghi đè bằng bản của tôi" lưu lại với phiên bản mới nhất. Khi không có thay đổi chưa lưu thì tự tải bản mới, không hỏi.

- [ ] **Step 1:** Viết test `history.test.ts`: `undo then redo restores`, `set after undo drops redo stack`, `coalesces typing within 800 ms`, `limit drops oldest`.
- [ ] **Step 2:** Viết test `history.api.test.ts`: `saving timeline twice creates one snapshot with previous content`, `keeps at most 50 snapshots`, `restore with stale If-Match returns 409`.
- [ ] **Step 3:** Viết test thành phần: `external change with unsaved edits shows ConflictBar`, `external change without edits reloads silently`.
- [ ] **Step 4:** Chạy, kỳ vọng FAIL.
- [ ] **Step 5:** Cài đặt.
- [ ] **Step 6:** Chạy, kỳ vọng PASS.
- [ ] **Step 7:** Commit (khi được phép): `feat(studio): undo/redo, history snapshots, conflict bar`

### Task 12: Bảng job, nút hành động, lệnh `studio ui` và test e2e

**Files:**
- Create: `studio/packages/web/src/components/JobPanel.tsx`, `studio/packages/e2e/package.json`, `studio/packages/e2e/test/studio.e2e.test.ts`
- Modify: `studio/packages/cli/src/main.ts` (lệnh `ui`), `README.md`, `AGENTS.md`
- Test: `studio/packages/web/test/JobPanel.test.tsx`, `studio/packages/e2e/test/studio.e2e.test.ts`

**Interfaces:**
- Consumes: mọi thứ ở trên, `launchChrome()` của Phase 1 Task 8.
- Produces:
  - `JobPanel`: thanh trên cùng của trang project có các nút "Tạo giọng tất cả shot", "Nghe thử bản mix" (gửi job `mix`, xong thì player chuyển `audio = 'mix'`), "Render proof", "Render final", "Tải MP4" (link tới `out/final.mp4` hoặc `out/proof.mp4` khi có). Danh sách job hiện loại, trạng thái, thanh tiến độ (không xác định khi `progress = null`), provider đã dùng, nút "Hủy" khi `queued`/`running`. Job `failed` với `code 'quota'` hiện "Hết quota ở <provider>" kèm select provider khác và nút "Chạy lại". Job `interrupted` hiện nút "Chạy lại". Chấm trạng thái kết nối dùng `useEvents().connected`.
  - `startStudio(opts: { port?: number; projectsDir: string; configPath: string; deps?: Partial<Deps>; open?: boolean }): Promise<{ url: string; close(): Promise<void> }>`: nếu `packages/web/dist/index.html` chưa có thì chạy `vite build` bằng API của Vite trước, gọi `queue.recover()`, rồi `listen({ host: '127.0.0.1', port })`. Port mặc định `4400`; port bận thì báo lỗi rõ, không tự đổi.
  - Lệnh CLI `ui [--port N] [--projects dir] [--config file] [--no-open]`: gọi `startStudio`, in URL, mở trình duyệt mặc định bằng `open` (macOS) trừ khi có `--no-open`.

- [ ] **Step 1:** Viết test `JobPanel.test.tsx`: `quota failure offers provider switch and rerun`, `cancel button sends DELETE`, `indeterminate progress when null`, `download link appears after render-final done`.
- [ ] **Step 2:** Viết test e2e (timeout 180 s, puppeteer-core 25.19.0 + Chrome hệ thống qua `launchChrome()`). `startStudio` với `projectsDir` tạm và `deps` giả: `runStep('script')` ghi script 2 shot, `runStep('storyboard')` ghi bản copy của `examples/vi-moon.timeline.json` có 2 shot; `render` là hàm thật của Phase 1. Luồng `creates project with fake provider, edits a sentence, player updates, renders proof`:
  - Mở `#/`, bấm "Project mới", điền chủ đề, bấm "Lưu và viết kịch bản". Đợi job `script` thành `done`.
  - Bấm "Tạo storyboard", đợi job `done`, mở trang storyboard.
  - Ghi lại `duration` bằng cách đọc `data-duration` của player. Sửa câu thoại shot đầu thành câu dài gấp đôi. Trong 3 s, `data-duration` tăng.
  - Bấm "Render proof", đợi job `done`. Expected: file `out/proof.mp4` tồn tại, ffprobe cho chiều rộng 960 (proof 16:9 nửa kích thước như Phase 1).
  - Đóng tab, mở tab mới cùng URL. Danh sách job vẫn có job `render-proof` trạng thái `done` (Review Focus 5).
- [ ] **Step 3:** Chạy `npx vitest run packages/web packages/e2e`. Expected: FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy lại. Expected: PASS. Chạy toàn bộ `npm test`, kỳ vọng tất cả PASS.
- [ ] **Step 6:** Kiểm tra bằng tay: `npm run studio -- ui`, làm một project thật với provider `claude-code` và preset giọng thật (nếu Phase 2/3 đã xong), render final, tải MP4 về.
- [ ] **Step 7:** Cập nhật `README.md` và `AGENTS.md`: lệnh `studio ui`, cách chạy `npm run dev -w web` cùng server khi phát triển UI.
- [ ] **Step 8:** Commit (khi được phép): `feat(studio): job panel, studio ui command, e2e`

---

## Ngoài phạm vi Phase 4

- Job `kind: "template"` (spec §4) chưa có màn sửa trong UI. Danh sách project chỉ tạo project timeline. Template vẫn chạy được bằng CLI của Phase 1.
- Spec §11 ghi "kéo cue". Phase 4 làm chọn cue bằng click vào từ và thanh trượt tỉ lệ. Kéo thả cue trên trục thời gian để lại sau.
- Không có đăng nhập hay nhiều người dùng. Bảo vệ chỉ dựa vào `127.0.0.1` cùng kiểm tra `Host` và `Origin`.

## Hoàn thành Phase 4 khi

- `npm test` pass toàn bộ trên host, kể cả test e2e.
- `npm run studio -- ui` mở trình duyệt. Từ trình duyệt, người dùng tạo project, viết kịch bản, tạo storyboard, sửa câu và tham số layer, chọn cue bằng click, tạo giọng một shot, nghe thử bản mix, render proof, render final và tải MP4, mà không mở file JSON nào.
- Hai tab cùng sửa một project không ghi đè lên nhau mà không báo.
- Restart server giữa chừng thì danh sách job vẫn còn, job dở dang hiện `interrupted`.
- Server không nhận kết nối từ địa chỉ khác `127.0.0.1`.
