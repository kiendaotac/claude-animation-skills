# Studio Phase 3: LLM (provider, router, prompt), kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Từ một `brief.json`, người dùng chạy `studio script` rồi `studio storyboard` và nhận được `timeline.json` hợp lệ (qua schema, kiểm params component và QA), bằng bất kỳ provider nào trong ba provider `claude-code`, `codex`, `local`. Khi hết quota, studio tự chuyển sang provider kế tiếp. Người dùng sửa được từng shot bằng `studio revise`.

**Kiến trúc:** Thêm package `studio/packages/llm` vào workspace của Phase 1.
- Ba adapter cùng cài interface `Provider`. Hai adapter đầu spawn CLI trên host (`claude -p`, `codex exec`). Adapter thứ ba gọi HTTP tới `llama-server` trên máy khác qua LAN.
- `router` chọn provider cho từng bước và chạy chuỗi fallback. Nó chỉ chuyển provider khi gặp `QuotaError` hoặc `TransportError`, và ghi mỗi lần gọi vào `llm-log.jsonl`.
- `repair` là vòng sửa lỗi: tách JSON, parse, validate, rồi gửi lỗi `path: message` lại cho model, tối đa 3 lần.
- `steps/` chứa ba bước `script`, `storyboard`, `revise-shot`. Mỗi bước dùng một prompt template tiếng Việt trong `prompts/*.md`.
- CLI của Phase 1 có thêm các lệnh `new`, `script`, `storyboard`, `revise`.

Mọi provider đều nhận một lời gọi không trạng thái (`system` + `prompt`). Vì vậy vòng sửa lỗi gửi lại toàn bộ ngữ cảnh ở mỗi lần thử, và đổi provider giữa chừng vẫn chạy tiếp được.

**Tech Stack:** Node 22.12+, TypeScript 5, zod 4, vitest 3, `node:child_process` (`spawn`), `fetch` có sẵn của Node. Không thêm dependency mới. Cần `claude` (Claude Code CLI, đã kiểm bản 2.1.119), `codex` (Codex CLI, **chưa có trên máy viết plan**) và `llama-server` của llama.cpp bản CUDA chạy trên máy khác.

**Spec:** `docs/superpowers/specs/2026-12-17-studio-design.md` (§3, §5, §6, §8). Plan này dựa trên các export của Phase 1: `docs/superpowers/plans/2026-12-17-studio-phase1-core-render.md`.

## Global Constraints

- Chạy trên host, không dùng Docker. Lệnh chuẩn: `cd studio && npm install`, `npm test`, `npm run studio -- <lệnh>`.
- LLM chỉ sinh JSON và không ghi số giây. `cue` chỉ là `{word:int>=0}` hoặc `{at:number 0..1}`.
- Studio chỉ gửi dữ liệu người dùng tới ba nơi: CLI `claude`, CLI `codex`, và `{llm.local.baseUrl}` trong `studio.config.json`. Không gọi endpoint nào khác, kể cả do output của model gợi ý.
- Spawn tiến trình bằng mảng args, không qua shell (`shell: false`). Prompt truyền qua stdin. Không đưa prompt dài vào argv.
- Cờ CLI và mẫu nhận diện hết quota lấy từ `--help` và stderr thật ghi trong `docs/superpowers/specs/spike-notes.md`. Không viết theo trí nhớ. Mẫu quota nằm trong config, không hard-code trong code.
- Vòng sửa lỗi tối đa 3 lần cho mỗi bước, tính chung qua mọi provider. `InvalidOutput` không kích hoạt fallback.
- Fallback mặc định là `claude-code → codex → local`, cấu hình được.
- Prompt viết tiếng Việt, ngắn gọn. Prompt của bước storyboard với `examples/vi-moon.timeline.json` phải nhỏ hơn 16 000 ký tự (gồm cả system).
- Mọi chuỗi model trả về được chuẩn hóa NFC (schema của Phase 1 đã làm việc này).
- Ghi file trong project theo kiểu ghi file tạm rồi `rename` (preview của Phase 1 watch thư mục cha nên vẫn bắt được). Trước khi ghi đè `script.json` hoặc `timeline.json`, chép bản cũ vào `projects/<id>/history/<tên>-<yyyymmdd-hhmmss>.json`.
- Không commit `studio.config.json`, `projects/`. Commit chỉ khi người dùng cho phép rõ ràng. Message dạng `feat(studio): ...`, không có dòng attribution.

## Review Focus

1. **JSON bị cắt cụt, hoặc có chữ thừa quanh JSON** (code fence, câu dẫn, khối `<think>…</think>` của Qwen, dấu phẩy thừa). `extractJson` lấy đúng khối JSON ngoài cùng. Nếu không lấy được thì sinh lỗi `$: không tìm thấy JSON hợp lệ` và đưa vào vòng sửa lỗi, không crash. (Task 2)
2. **Model bịa tên component không có trong catalog, hoặc params sai.** Lỗi trả về dạng `shots.2.layers.0.component: không có component "rocket"; chỉ dùng: background, planet, label` và được gửi lại cho model. (Task 9, 11)
3. **Lời thoại vượt thời lượng mục tiêu.** Bước script ước lượng thời lượng bằng `estimateWords`. Nếu ngoài khoảng `0.8..1.1 × targetSeconds` thì sinh lỗi kèm số từ cần cắt hoặc thêm. Bước storyboard không được đổi lời thoại. (Task 10, 11)
4. **CLI treo không trả về.** Mỗi lần gọi có `timeoutMs`. Hết giờ thì kill cả process group (SIGTERM, 5 giây sau SIGKILL) và ném `TransportError('timeout')`. Không để lại tiến trình con mồ côi. (Task 3)
5. **Hết quota giữa vòng sửa lỗi.** Router chuyển sang provider kế tiếp và gửi đúng lời gọi đang dở (prompt gốc, output lỗi gần nhất, danh sách lỗi). Bộ đếm lần sửa không reset. Log ghi cả hai provider. (Task 8, 9)
6. **Hook, CLAUDE.md và plugin toàn cục của người dùng chèn chữ vào output của `claude -p`.** Adapter chạy trong thư mục tạm rỗng, tắt tool, tắt slash command, tắt MCP và tắt nguồn setting theo đúng kết quả spike. Có test kiểm tra args. (Task 1, 4)

---

## Cấu trúc file

```
studio/
  studio.config.example.json                 mẫu config (commit được), mục llm lấy từ spike
  packages/schema/src/{brief.ts,script.ts}   BriefSchema, ScriptSchema (Task 10)
  packages/components/src/check.ts           checkJob dùng chung cho CLI validate và LLM (Task 9)
  packages/llm/
    src/errors.ts        QuotaError, TransportError, InvalidOutput
    src/types.ts         Provider, GenerateRequest, ProviderId, Usage
    src/extract.ts       extractJson
    src/proc.ts          runProcess (spawn + timeout + kill group)
    src/quota.ts         classifyFailure
    src/providers/{claude-code.ts,codex.ts,local.ts,fake.ts}
    src/config.ts        LlmConfig (zod), loadConfig
    src/router.ts        createRouter, llm-log.jsonl
    src/repair.ts        generateValidated
    src/prompts.ts       renderPrompt
    src/project.ts       đường dẫn project, ghi atomic, backup history
    src/steps/{script.ts,storyboard.ts,revise.ts}
    src/index.ts
    prompts/{script.md,storyboard.md,revise-shot.md,repair.md}
    test/…               mỗi file src có file test tương ứng, test/bin/ chứa CLI giả
  packages/cli/src/main.ts                   thêm lệnh new, script, storyboard, revise
docs/superpowers/specs/spike-notes.md        thêm mục "Phase 3"
docs/superpowers/plans/phase3-manual-checklist.md   checklist chạy thật 3 provider (Task 13)
```

---

### Task 0 (spike): cờ CLI, stderr hết quota, response_format của llama-server

Task này không viết code trong `studio/`. Nó tạo ra dữ kiện để các task sau dùng. Tất cả ghi vào mục `## Phase 3` trong `docs/superpowers/specs/spike-notes.md`.

**Đã xác minh từ `claude --help` (Claude Code 2.1.119) trên máy viết plan:** `-p/--print`, `--output-format text|json|stream-json`, `--json-schema <schema>`, `--system-prompt <prompt>`, `--append-system-prompt`, `--model <model>`, `--tools <tools...>` (`""` để tắt hết tool), `--no-session-persistence`, `--max-budget-usd`, `--setting-sources <sources>`, `--strict-mcp-config`, `--mcp-config`, `--disable-slash-commands`, `--input-format text|stream-json`, `--permission-mode`. Cờ `--bare` có tồn tại, nhưng **không được dùng**: help ghi rõ `--bare` chỉ nhận `ANTHROPIC_API_KEY` và không đọc OAuth, nên sẽ không dùng được phiên đăng nhập sẵn có.

**Chưa xác minh với `claude`:** `-p` có đọc prompt từ stdin khi không có đối số prompt không; cờ `--system-prompt-file` (chỉ xuất hiện trong mô tả của `--bare`, không có dòng riêng); cấu trúc JSON của `--output-format json` (trường chứa kết quả là `result` hay `structured_output`, có `is_error`, `usage` không); `--setting-sources ""` có được chấp nhận không; exit code và stderr khi hết quota.

**Chưa xác minh với `codex`:** máy viết plan không có `codex`. Mọi cờ đều phải lấy từ `codex exec --help` trên máy làm việc: cách đưa prompt qua stdin, cờ ghi tin nhắn cuối ra file, cờ nhận JSON Schema cho output, cờ sandbox chỉ đọc, cờ bỏ kiểm tra git repo, cờ chọn model, định dạng output JSON (nếu có), exit code và stderr khi hết quota.

- [ ] **Step 1:** Chạy `claude --version`, `claude --help`, `codex --version`, `codex --help`, `codex exec --help`. Dán nguyên văn phần cờ dùng tới vào spike-notes.
- [ ] **Step 2:** Trong một thư mục tạm rỗng, chạy `echo 'Trả về JSON {"ok":true}' | claude -p --output-format json --json-schema '{"type":"object","properties":{"ok":{"type":"boolean"}},"required":["ok"]}' --tools "" --no-session-persistence --strict-mcp-config --disable-slash-commands --setting-sources ""`. Ghi lại: stdin có được nhận không, JSON envelope đầy đủ (tên trường kết quả, `is_error`, `usage`, `total_cost_usd` nếu có), exit code. Nếu `--setting-sources ""` bị từ chối thì thử giá trị hẹp nhất được nhận và ghi lại.
- [ ] **Step 3:** Kiểm tra ô nhiễm output. Lặp Step 2 khi không có `--setting-sources` và `--disable-slash-commands`, so sánh hai output. Ghi rõ tổ hợp cờ nào cho output không có chữ do hook hay plugin chèn vào. Thử thêm khi đang chạy bên trong một phiên Claude Code (biến môi trường kiểu `CLAUDECODE`) xem `claude -p` lồng nhau có chạy không. Nếu cần xóa biến nào khỏi env khi spawn thì ghi lại.
- [ ] **Step 4:** Làm tương tự Step 2 với `codex exec` dựa trên help ở Step 1: prompt qua stdin, schema qua file, kết quả qua file hoặc stdout, sandbox chỉ đọc, thư mục tạm. Ghi lệnh chạy được và output. Ghi lại schema có bị từ chối khi có trường optional hay khi thiếu `additionalProperties:false` không.
- [ ] **Step 5:** Stderr khi hết quota. Người dùng tự gây hết quota, hoặc chép lại stderr và exit code từ lần hết quota gần nhất, cho cả `claude` và `codex`. Ghi nguyên văn. Từ đó rút ra danh sách regex (không phân biệt hoa thường) cho mỗi provider. Ghi cả stderr của một lỗi không phải quota (mất mạng, chưa đăng nhập) để chắc regex không bắt nhầm.
- [ ] **Step 6:** `llama-server` trên máy CUDA. Gọi `curl {baseUrl}/v1/models` (máy làm việc tự điền baseUrl) và ghi tên model. Gửi `POST /v1/chat/completions` ba lần: (a) `response_format: {type:"json_schema", json_schema:{name:"out", schema:<schema nhỏ>}}`; (b) cùng kiểu đó với `jobJsonSchema()` của Phase 1; (c) không có `response_format`. Ghi lại: server có nhận (a) và (b) không, lỗi chuyển grammar nếu có, thời gian, trường `usage`, và output có khối `<think>` hay trường `reasoning_content` không.
- [ ] **Step 6b:** Với `codex exec`, ghi lại nó có bật tool web hay mạng mặc định không, và cờ nào tắt được (để giữ ràng buộc chỉ gửi dữ liệu tới 3 nơi đã cấu hình).
- [ ] **Step 7:** Tạo `studio/studio.config.example.json` với mục `llm` theo kết quả: `bin`, `extraArgs`, `quotaPatterns` của từng provider, `local.schemaMode` (`json_schema`, `json_object` hoặc `none`), và `local.baseUrl` là `http://192.168.x.x:8080` (giá trị giữ chỗ).
- [ ] **Step 8:** Commit (khi được phép): `docs(studio): phase 3 spike notes and config example`

### Task 1: Khung package, lớp lỗi, interface Provider và provider giả

**Files:**
- Create: `studio/packages/llm/package.json`, `tsconfig.json`, `src/errors.ts`, `src/types.ts`, `src/providers/fake.ts`, `src/index.ts`
- Modify: `studio/package.json` (thêm workspace `packages/llm`)
- Test: `studio/packages/llm/test/fake.test.ts`

**Interfaces:**
- Produces:
  - `type ProviderId = 'claude-code' | 'codex' | 'local'`
  - `type Usage = { inputTokens?: number; outputTokens?: number; costUsd?: number }`
  - `type GenerateRequest = { system: string; prompt: string; jsonSchema: object; timeoutMs: number; onUsage?: (u: Usage) => void; signal?: AbortSignal }`
  - `interface Provider { id: ProviderId; generate(req: GenerateRequest): Promise<string> }`. Chữ ký giữ đúng §8 của spec. Token được báo qua callback `onUsage` để không phải đổi kiểu trả về.
  - `class LlmError extends Error { provider?: ProviderId; detail?: string }`. Ba lớp con: `QuotaError`, `TransportError` (có thêm `reason: 'timeout' | 'spawn' | 'exit' | 'http' | 'network' | 'aborted'`), `InvalidOutput`.
  - `fakeProvider(id: ProviderId, script: (string | Error)[]): Provider & { calls: GenerateRequest[] }`. Mỗi lần gọi lấy phần tử kế tiếp: chuỗi thì trả về, Error thì ném. Hết phần tử thì ném `Error('fake exhausted')`.

- [ ] **Step 1:** Viết test:
  - `fake returns scripted strings in order and records calls`
  - `fake throws scripted QuotaError and it is instanceof LlmError`
  - `TransportError keeps reason`
- [ ] **Step 2:** Chạy `cd studio && npx vitest run packages/llm`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): llm package skeleton and error classes`

### Task 2: Tách JSON khỏi output của model

**Files:**
- Create: `studio/packages/llm/src/extract.ts`
- Test: `studio/packages/llm/test/extract.test.ts`

**Interfaces:**
- Produces: `extractJson(raw: string): { ok: true; value: unknown } | { ok: false; error: { path: '$'; message: string } }`

Thứ tự xử lý:
1. Bỏ mọi khối `<think>…</think>`. Nếu chỉ có thẻ mở mà không có thẻ đóng thì bỏ từ thẻ mở tới hết chuỗi.
2. Nếu có code fence ` ```json ` hoặc ` ``` ` thì lấy nội dung fence đầu tiên parse được.
3. Không thì quét tìm `{` hoặc `[` đầu tiên, tìm dấu đóng tương ứng (bỏ qua ký tự trong chuỗi có escape) rồi `JSON.parse` đoạn đó.
4. Không sửa JSON hỏng (không tự xóa dấu phẩy thừa). JSON hỏng thì trả lỗi để vòng sửa lỗi xử lý.

Message lỗi ghi rõ trường hợp: `không tìm thấy JSON`, `JSON bị cắt cụt (thiếu dấu đóng)`, hoặc `JSON sai cú pháp: <message của JSON.parse>`.

- [ ] **Step 1:** Viết test:
  - `plain object` → ok.
  - `fenced json with prose before and after` → ok, giá trị đúng.
  - `think block then json` → ok.
  - `unterminated think block` (`<think>abc` rồi hết chuỗi) → `không tìm thấy JSON`.
  - `braces inside strings`: `{"a":"}{"}` → ok.
  - `truncated json` (`{"shots":[{"id":"a"`) → message chứa `cắt cụt`.
  - `trailing comma` → message chứa `sai cú pháp`.
  - `empty string` → `không tìm thấy JSON`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): robust json extraction from model output`

### Task 3: Chạy tiến trình có timeout và nhận diện hết quota

**Files:**
- Create: `studio/packages/llm/src/proc.ts`, `src/quota.ts`, `test/bin/sleep.mjs`, `test/bin/echo-stdin.mjs`, `test/bin/fail.mjs`
- Test: `studio/packages/llm/test/proc.test.ts`, `quota.test.ts`

**Interfaces:**
- Produces:
  - `runProcess(cmd: string, args: string[], opts: { stdin?: string; cwd: string; env?: NodeJS.ProcessEnv; timeoutMs: number; signal?: AbortSignal }): Promise<{ code: number | null; signal: string | null; stdout: string; stderr: string; ms: number; timedOut: boolean }>`. Spawn với `shell: false`, `detached: true`, stdio `pipe`. Ghi `stdin` rồi đóng. Hết `timeoutMs` thì `process.kill(-child.pid, 'SIGTERM')`, 5 giây sau còn sống thì `SIGKILL`. `signal` bị abort thì kill group theo đúng cách đó rồi ném `TransportError('aborted')`. Vì tiến trình con `detached` không nhận SIGINT của cha, đây là đường duy nhất để Ctrl+C ở CLI dừng được nó. `signal` được truyền xuyên qua `GenerateRequest.signal`, `Router.generate` và `generateValidated` (thêm `signal?: AbortSignal` vào các kiểu đó; `TransportError.reason` có thêm `'aborted'`). Router không fallback khi `reason === 'aborted'`. Giới hạn stdout và stderr ở 8 MB mỗi luồng, quá thì kill và trả `timedOut: false`, `code: null`. Lỗi spawn (ENOENT) ném `TransportError('spawn')` có message chứa tên lệnh.
  - `classifyFailure(provider: ProviderId, r: { code; stderr; stdout }, quotaPatterns: string[]): QuotaError | TransportError`. Nếu một regex trong `quotaPatterns` khớp stderr hoặc stdout thì trả `QuotaError`, không thì trả `TransportError('exit')`. `detail` là 2000 ký tự cuối của stderr.

Script giả trong `test/bin/` là file Node chạy bằng `process.execPath`: `sleep.mjs` spawn thêm một tiến trình con cùng ngủ lâu rồi in pid con ra stdout; `echo-stdin.mjs` in lại stdin; `fail.mjs` ghi đối số thứ nhất ra stderr rồi `exit(2)`.

- [ ] **Step 1:** Viết test:
  - `passes stdin and returns stdout`: chuỗi 200 000 ký tự có dấu tiếng Việt đi qua stdin và trả về nguyên vẹn.
  - `timeout kills the whole process group` (timeout test 15 s): `sleep.mjs` với `timeoutMs: 300`. Kết quả `timedOut === true`. Sau đó `process.kill(childPid, 0)` ném `ESRCH` (tiến trình cháu cũng chết).
  - `SIGKILL after 5 s when SIGTERM is ignored` (timeout test 15 s): `sleep.mjs --ignore-term` bỏ qua SIGTERM, vẫn bị kill trong khoảng 5..7 s.
  - `abort signal kills group and throws TransportError aborted`
  - `missing binary throws TransportError spawn`
  - `args are not shell-interpreted`: truyền đối số `'$(touch /tmp/pwn-<random>)'` cho `echo-stdin.mjs`. File không được tạo ra.
  - `classifyFailure matches configured pattern`: pattern `usage limit`, stderr `You've hit your usage limit` → `QuotaError`.
  - `classifyFailure without patterns gives TransportError`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): process runner with group kill and quota classifier`

### Task 4: Adapter `claude-code`

**Files:**
- Create: `studio/packages/llm/src/providers/claude-code.ts`, `test/bin/fake-claude.mjs`
- Test: `studio/packages/llm/test/claude-code.test.ts`

**Interfaces:**
- Consumes: `runProcess`, `classifyFailure` (Task 3), `extractJson` không dùng ở đây (adapter trả chuỗi thô).
- Produces:
  - `claudeArgs(req: GenerateRequest, cfg: ClaudeCfg): string[]`, hàm thuần, export để test.
  - `parseClaudeOutput(stdout: string): { text: string; usage?: Usage; isError: boolean }`, hàm thuần. Chỉ đọc các trường đã ghi trong spike-notes.
  - `claudeCodeProvider(cfg: ClaudeCfg): Provider`, với `ClaudeCfg = { bin: string; model?: string; extraArgs: string[]; quotaPatterns: string[]; env?: Record<string, string | null> }`. Giá trị `null` trong `env` nghĩa là xóa biến đó khi spawn (dùng nếu spike Step 3 phát hiện cần xóa).

Quy tắc:
- Args bắt đầu bằng `-p --output-format json --no-session-persistence --tools "" --strict-mcp-config --disable-slash-commands`, cộng `--setting-sources` theo spike, `--system-prompt <system>`, `--json-schema <JSON.stringify(schema)>`, `--model` nếu có, rồi `extraArgs`. Prompt **không** nằm trong argv mà đi qua stdin. Nếu spike cho thấy `-p` không đọc stdin thì ghi prompt ra file tạm và dùng cách spike xác nhận được. Không đưa prompt vào argv.
- Không bao giờ có `--bare`, `--dangerously-skip-permissions`, `--allow-dangerously-skip-permissions`.
- `cwd` là một thư mục tạm rỗng tạo bằng `fs.mkdtemp`, xóa sau khi gọi xong.
- Exit khác 0, hoặc envelope có `is_error: true`, thì gọi `classifyFailure`. Exit 0 nhưng stdout không parse được envelope thì ném `TransportError('exit')` có `detail` là 500 ký tự đầu stdout.
- Có `usage` thì gọi `req.onUsage`.

`fake-claude.mjs` đọc biến môi trường `FAKE_MODE` (`ok`, `quota`, `hang`, `garbage`) và in ra đúng envelope đã ghi trong spike-notes, hoặc stderr quota đã ghi.

- [ ] **Step 1:** Viết test:
  - `args never contain the prompt`: prompt 50 000 ký tự, không phần tử nào của `claudeArgs` chứa chuỗi đó.
  - `args isolate user config`: có `--tools`, `""`, `--strict-mcp-config`, `--disable-slash-commands`, `--no-session-persistence`. Không có `--bare` và không có cờ nào chứa `dangerously`.
  - `parses spike envelope`: dùng nguyên văn envelope trong spike-notes làm fixture, `text` và `usage` đúng.
  - `quota stderr becomes QuotaError` (`FAKE_MODE=quota`, pattern lấy từ config example).
  - `hang becomes TransportError timeout` (`timeoutMs: 500`).
  - `garbage stdout becomes TransportError exit`
  - `runs in an empty temp cwd`: fake in `process.cwd()`, thư mục đó rỗng và đã bị xóa sau khi gọi.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): claude-code provider`

### Task 5: Adapter `codex`

**Files:**
- Create: `studio/packages/llm/src/providers/codex.ts`, `test/bin/fake-codex.mjs`
- Test: `studio/packages/llm/test/codex.test.ts`

**Interfaces:**
- Consumes: `runProcess`, `classifyFailure`.
- Produces: `codexArgs(req, cfg, files: { schemaFile: string; outFile: string }): string[]`, `codexProvider(cfg: CodexCfg): Provider`, với `CodexCfg = { bin: string; model?: string; extraArgs: string[]; quotaPatterns: string[]; useSchema: boolean }`.

Quy tắc (chỉ dùng cờ đã ghi ở Task 0 Step 1 và Step 4):
- Codex không có cờ system prompt riêng (nếu spike không thấy) thì ghép `system` vào đầu stdin, ngăn với prompt bằng dòng `---`.
- Schema ghi ra `schemaFile`. Kết quả đọc từ `outFile` nếu spike xác nhận có cờ ghi tin nhắn cuối ra file, không thì đọc stdout theo định dạng spike ghi lại.
- `useSchema: false` (khi spike Step 4 cho thấy Codex từ chối schema do zod sinh ra) thì không truyền schema. Khi đó output dựa vào prompt và vòng sửa lỗi.
- Sandbox chỉ đọc, cwd là thư mục tạm rỗng, giống Task 4.

- [ ] **Step 1:** Viết test:
  - `args never contain the prompt`
  - `args use read-only sandbox flag from spike`
  - `reads result from out file`
  - `omits schema when useSchema is false`
  - `quota stderr becomes QuotaError`
  - `hang becomes TransportError timeout`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): codex provider`

### Task 6: Adapter `local` (llama.cpp `llama-server`)

**Files:**
- Create: `studio/packages/llm/src/providers/local.ts`
- Test: `studio/packages/llm/test/local.test.ts`

**Interfaces:**
- Produces: `localProvider(cfg: LocalCfg, fetchImpl?: typeof fetch): Provider`, với `LocalCfg = { baseUrl: string; model: string; schemaMode: 'json_schema' | 'json_object' | 'none'; temperature: number; maxTokens: number; quotaPatterns: string[] }`.

Quy tắc:
- Gửi đúng một request `POST {baseUrl}/v1/chat/completions` (bỏ `/` thừa ở cuối `baseUrl`). Body gồm `model`, `messages: [{role:'system'}, {role:'user'}]`, `temperature` (mặc định 0.3), `max_tokens` (mặc định 8192), `stream: false`. Chỉ có nội dung chữ, không có ảnh (model không có vision).
- `schemaMode = 'json_schema'` gửi `response_format: { type: 'json_schema', json_schema: { name: 'out', schema } }`. `json_object` gửi `{ type: 'json_object' }`. `none` không gửi gì. Chọn theo spike Step 6.
- Timeout bằng `AbortSignal.timeout(timeoutMs)`, hết giờ ném `TransportError('timeout')`. Lỗi kết nối ném `TransportError('network')`. HTTP khác 2xx ném `TransportError('http')` có `detail` là body đã cắt. Model local không có quota, nhưng vẫn chạy `quotaPatterns` (mặc định rỗng) để thống nhất.
- Trả `choices[0].message.content`. Nội dung rỗng mà có `reasoning_content` thì vẫn trả `content` (rỗng). Khi đó `extractJson` báo lỗi và vòng sửa lỗi xử lý.
- `finish_reason === 'length'` thì thêm vào đầu chuỗi trả về một dòng `<!-- truncated -->`. Vòng sửa lỗi dùng dòng này để nhắc model rút gọn.
- `usage.prompt_tokens` và `usage.completion_tokens` được báo qua `onUsage`.

- [ ] **Step 1:** Viết test với `node:http` server giả trên `127.0.0.1`:
  - `posts only to baseUrl chat completions`: server giả ghi lại URL. Đúng một request, path `/v1/chat/completions`.
  - `sends json_schema response_format`
  - `json_object and none modes`
  - `slow server becomes TransportError timeout`
  - `connection refused becomes TransportError network`
  - `500 becomes TransportError http with body`
  - `finish_reason length marks output truncated`
  - `reports usage`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): local llama-server provider`

### Task 7: Config mục `llm` và tạo provider

Phase 1 chưa có bộ đọc `studio.config.json`, và Phase 2 (giọng đọc, mục `voices`) chưa có plan. Task này tạo `loadConfig` dùng chung. Nó chỉ validate mục `llm` và giữ nguyên các mục khác (`voices`…) để Phase 2 thêm schema của mình sau.

**Files:**
- Create: `studio/packages/llm/src/config.ts`
- Test: `studio/packages/llm/test/config.test.ts`

**Interfaces:**
- Produces:
  - `LlmConfigSchema` (zod) và `type LlmConfig = { providers: { 'claude-code': ClaudeCfg; codex: CodexCfg; local: LocalCfg }; fallback: ProviderId[]; autoFallback: boolean; steps: Partial<Record<StepName, ProviderId>>; timeouts: Record<StepName, number>; maxRepairs: number; projectsDir: string }`.
  - `type StepName = 'script' | 'storyboard' | 'revise-shot'`
  - `loadConfig(path?: string): { llm: LlmConfig; raw: Record<string, unknown> }`. Đường dẫn mặc định là `studio/studio.config.json`. Không có file thì dùng toàn bộ giá trị mặc định. Sai schema thì ném lỗi có các dòng `llm.<path>: message`.
  - `createProviders(llm: LlmConfig): Record<ProviderId, Provider>`

Giá trị mặc định: `fallback = ['claude-code','codex','local']`, `autoFallback = true`, `maxRepairs = 3`, `timeouts = { script: 180000, storyboard: 300000, 'revise-shot': 120000 }`, `projectsDir = 'projects'` (tính từ thư mục `studio/`), `quotaPatterns = []`, `local.baseUrl` không có mặc định. `baseUrl` phải là URL `http:` hoặc `https:`. Không có `baseUrl` thì provider `local` bị bỏ khỏi chuỗi fallback, kèm cảnh báo.

- [ ] **Step 1:** Viết test:
  - `missing file gives defaults`
  - `parses studio.config.example.json`
  - `keeps unknown top-level sections like voices`
  - `rejects fallback with unknown provider`: path `llm.fallback.1`.
  - `rejects non-http baseUrl` (`file:///etc/passwd`).
  - `local dropped from fallback when baseUrl missing`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): llm config and provider factory`

### Task 8: Router, fallback và `llm-log.jsonl`

**Files:**
- Create: `studio/packages/llm/src/router.ts`
- Test: `studio/packages/llm/test/router.test.ts`

**Interfaces:**
- Consumes: `Provider`, `LlmConfig`, các lớp lỗi.
- Produces:
  - `createRouter(providers: Record<ProviderId, Provider>, llm: LlmConfig, log: (entry: LogEntry) => void): Router`
  - `interface Router { generate(step: StepName, req: Omit<GenerateRequest,'timeoutMs'>, opts: { provider?: ProviderId; attempt: number; signal?: AbortSignal }): Promise<{ text: string; provider: ProviderId }> }`
  - `type LogEntry = { ts: string; step: StepName; attempt: number; provider: ProviderId; ms: number; ok: boolean; usage?: Usage; error?: { kind: 'quota' | 'transport' | 'invalid'; reason?: string; message: string } }`. `message` cắt còn 300 ký tự. Log không chứa prompt hay output.
  - `jsonlLogger(file: string): (e: LogEntry) => void`, ghi nối thêm một dòng mỗi lần gọi.

Quy tắc chọn provider:
- Provider đầu tiên là `opts.provider`, nếu không có thì `llm.steps[step]`, nếu không có nữa thì `llm.fallback[0]`.
- Danh sách thử là provider đầu tiên, theo sau là các provider còn lại của `fallback` theo thứ tự, không lặp lại.
- Khi `QuotaError` hoặc `TransportError` xảy ra và `autoFallback` bật, router chuyển sang provider kế tiếp. Provider vừa báo `QuotaError` bị đánh dấu "hết quota" trong suốt vòng đời của router và bị bỏ qua ở các lần gọi sau.
- Khi `autoFallback` tắt, hoặc đã hết danh sách, router ném lỗi cuối cùng. Message liệt kê mọi provider đã thử và lý do.
- Lỗi khác (kể cả lỗi không phải `LlmError`) được ném ngay, không fallback.
- `timeoutMs` lấy từ `llm.timeouts[step]`.

- [ ] **Step 1:** Viết test với `fakeProvider`:
  - `uses explicit provider first`
  - `falls back on QuotaError in configured order`
  - `falls back on TransportError`
  - `does not fall back on plain Error`
  - `skips provider marked exhausted on next call`
  - `autoFallback false rethrows first error`
  - `all failed lists every provider in message`
  - `logs one entry per provider attempt with usage`
  - `log entries never contain prompt text`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): provider router with fallback and jsonl log`

### Task 9: `checkJob` dùng chung và vòng sửa lỗi

Ở Phase 1, việc kiểm params component và chạy `qa` nằm ngay trong lệnh `validate` của CLI (Task 11). Task này tách phần đó ra thành hàm dùng chung để vòng sửa lỗi gọi được. Lệnh `validate` được sửa lại để gọi hàm này, hành vi không đổi.

**Files:**
- Create: `studio/packages/components/src/check.ts`, `studio/packages/llm/src/repair.ts`, `studio/packages/llm/prompts/repair.md`
- Modify: `studio/packages/components/src/index.ts` (export), `studio/packages/cli/src/main.ts` (lệnh `validate` gọi `checkJob`)
- Test: `studio/packages/components/test/check.test.ts`, `studio/packages/llm/test/repair.test.ts`

**Interfaces:**
- Consumes: `parseJob`, `estimateWords`, `resolve`, `qa`, `getComponent`, `registry`, `frameSize`, `Warning` (Phase 1).
- Produces:
  - `type Issue = { path: string; message: string }`
  - `checkJob(input: unknown): { ok: true; job: Job; warnings: Warning[] } | { ok: false; errors: Issue[] }`. Gồm: `parseJob`; với mỗi layer, component không có trong `registry` thì lỗi `shots.N.layers.M.component: không có component "<x>"; chỉ dùng: <danh sách>`; params sai thì lỗi `shots.N.layers.M.params.<k>: <message>`. Sau đó resolve bằng `estimateWords`, chạy `qa`. Job `template` thì chỉ chạy `parseJob`.
  - `warningsToIssues(ws: Warning[], codes: Warning['code'][]): Issue[]`. Đổi warning thành lỗi để gửi cho model, path là `shots.<index của shot>.layers.<layer>` hoặc `shots.<index>`.
  - `generateValidated<T>(router: Router, step: StepName, req: { system: string; prompt: string; jsonSchema: object }, validate: (v: unknown) => { ok: true; value: T; warnings?: Issue[] } | { ok: false; errors: Issue[]; soft?: { value: T } }, opts: { provider?: ProviderId; maxRepairs: number; rawDir?: string; signal?: AbortSignal }): Promise<{ value: T; provider: ProviderId; attempts: number; warnings: Issue[]; degraded: boolean }>`
  - `soft` nghĩa là output đã qua schema, chỉ còn lỗi "mềm" (thời lượng, bố cục). Hết lượt sửa mà lần cuối có `soft` thì trả `{ value: soft.value, warnings: errors, degraded: true }` thay vì ném lỗi. Không có `soft` thì ném `InvalidOutput`.

Quy tắc của vòng sửa lỗi:
- Lần 1 gửi prompt gốc. Lần sau gửi `renderPrompt('repair', { original, previous, errors })`. Trong đó `previous` là output lỗi gần nhất (cắt ở 20 000 ký tự, cắt thì ghi chú `[đã cắt]`), `errors` là tối đa 30 dòng `path: message`. Nếu output có dòng `<!-- truncated -->`, thêm lỗi `$: output bị cắt vì quá dài; hãy viết ngắn hơn`.
- Mỗi lần thử là một lời gọi `router.generate` với `attempt` tăng dần. Vì router tự fallback, khi gặp quota ở lần 2 thì provider kế tiếp nhận đúng prompt sửa lỗi của lần 2, bộ đếm không reset.
- Tổng số lần gọi tối đa là `1 + maxRepairs`. Hết lượt mà vẫn sai thì ném `InvalidOutput`, message chứa danh sách lỗi cuối. `InvalidOutput` không gây fallback.
- Nếu có `rawDir`, ghi output thô của mỗi lần thử vào `rawDir/<step>-<ts>-<attempt>.txt` để debug. Thư mục này nằm trong `projects/<id>/llm/`, đã gitignore.

- [ ] **Step 1:** Viết test `check.test.ts`:
  - `vi-moon example is ok`
  - `unknown component lists catalog names`: component `rocket` cho path `shots.0.layers.1.component` và message chứa `background, planet, label`.
  - `bad params give params path`: `planet.r = 2` cho path `shots.0.layers.1.params.r`.
  - `qa warnings are returned not errors`
- [ ] **Step 2:** Viết test `repair.test.ts` với `fakeProvider` và router thật:
  - `valid first answer takes one call`
  - `fenced answer with prose is accepted`
  - `invalid then valid takes two calls and second prompt contains the error path`
  - `gives up after 1 + maxRepairs calls with InvalidOutput`: 4 output sai liên tiếp, đúng 4 lần gọi.
  - `InvalidOutput does not trigger fallback`: provider thứ hai không được gọi lần nào.
  - `quota mid-repair switches provider and keeps attempt count`: claude trả output sai, sau đó ném `QuotaError`; codex trả output đúng. Kết quả `provider === 'codex'`, `attempts === 2`, prompt codex nhận chứa danh sách lỗi của lần 1.
  - `truncated marker adds shorten hint`
  - `soft failure after max repairs returns value with warnings, hard failure still throws`: 4 lần trả `{ok:false, soft}` thì kết quả có `degraded === true`; 4 lần trả lỗi không có `soft` thì ném `InvalidOutput`.
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt. Sửa lệnh `validate` để gọi `checkJob`. Chạy lại test CLI của Phase 1, kỳ vọng vẫn PASS.
- [ ] **Step 5:** Chạy toàn bộ `npm test`, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): shared job check and repair loop`

### Task 10: Brief, script schema, prompt template và bước `script`

**Files:**
- Create: `studio/packages/schema/src/brief.ts`, `script.ts` (export trong `index.ts`)
- Create: `studio/packages/llm/src/prompts.ts`, `src/project.ts`, `src/steps/script.ts`, `prompts/script.md`, `studio/examples/vi-moon.brief.json`
- Test: `studio/packages/schema/test/brief-script.test.ts`, `studio/packages/llm/test/script.test.ts`, `prompts.test.ts`

**Interfaces:**
- Produces:
  - Trong `schema/src/brief.ts`: `BriefSchema`: `{ version: 1; title: string ≤80; topic: string ≤2000; audience?: string ≤200; targetSeconds: 5..600; aspect: <dùng lại zod enum aspect của schema/src/timeline.ts, không import type Aspect từ core>; style: 'nebula'|'paper'; voice: { preset: string }; music?: <giống music của TimelineJob>; notes?: string ≤2000 }`. Mọi chuỗi chuẩn hóa NFC, giống Phase 1.
  - Trong `schema/src/script.ts`: `ScriptSchema`: `{ version: 1; shots: { id: /^[a-z0-9-]{1,40}$/, không trùng; narration: string 1..400 }[] (1..60); claims: { text: string ≤300; shot: string }[] }`. `claims[].shot` phải trỏ tới một `id` có thật, sai thì path `claims.N.shot`.
  - Trong `schema/src/{brief,script}.ts`: `parseBrief(input)`, `parseScript(input)`: cùng kiểu trả về như `parseJob`.
  - `briefJsonSchema()`, `scriptJsonSchema()`: dùng `z.toJSONSchema`.
  - Trong `llm/src/steps/script.ts` (không đặt trong `schema`, vì cần `estimateWords` của core, mà core đã phụ thuộc schema): `scriptDuration(script): number` = tổng theo shot của `max(1.5, e_cuối + 0.35)`, dùng `estimateWords`. Đây là đúng quy tắc độ dài shot của resolver Phase 1 khi không có `minSeconds` và `hold`.
  - `wordBudget(targetSeconds): { words: number; shots: number }`. `words = round(targetSeconds · 3.4)` (4 âm tiết mỗi giây, trừ khoảng 15% cho các quãng nghỉ sau dấu câu). `shots = clamp(round(targetSeconds / 8), 1, 60)`.
  - Trong `llm/src/prompts.ts`: `renderPrompt(name: 'script' | 'storyboard' | 'revise-shot' | 'repair', vars: Record<string, string>): { system: string; prompt: string }`. File template có hai phần, ngăn bằng dòng `=== prompt ===`. Biến viết dạng `{{ten}}`. Biến thiếu hoặc thừa thì ném lỗi.
  - Trong `llm/src/project.ts`: `projectPaths(llm: LlmConfig, id: string): { dir; brief; script; timeline; log; rawDir; historyDir }`. `id` phải khớp `/^[a-z0-9-]{1,40}$/` để không thoát ra ngoài `projectsDir`.
  - `writeAtomic(file: string, data: unknown): Promise<void>`: backup vào `history/` nếu file đã có, ghi `.tmp`, rồi `rename`.
  - `runScriptStep(ctx: { router: Router; llm: LlmConfig; id: string; provider?: ProviderId }): Promise<{ provider; attempts; seconds: number; warnings: Issue[] }>`

Nội dung `prompts/script.md` (tiếng Việt, khoảng 30 dòng):
- System: vai người viết kịch bản video khoa học tiếng Việt, giọng đọc tự nhiên. Chỉ trả về JSON đúng schema, không giải thích. Mỗi shot là một ý, từ 1 tới 3 câu. Số viết bằng chữ khi đọc lên dễ nghe hơn. `claims` liệt kê các khẳng định số liệu hoặc sự kiện cần kiểm chứng.
- Prompt: `{{brief}}` (JSON của brief), `{{words}}`, `{{shots}}`, `{{seconds}}`, và một ví dụ một shot.

Validate của bước script: `parseScript` trước. Sau đó tính `scriptDuration`. Nếu ngoài khoảng `0.8..1.1 × targetSeconds` thì sinh lỗi `shots: thời lượng ước tính <x.x> s, mục tiêu <y> s; hãy <cắt bớt|thêm> khoảng <n> từ`, với `n = round(|x − y| · 3.4)`. Lỗi thời lượng được trả dưới dạng `{ ok: false, errors, soft: { value } }`. Nhờ vậy, nếu hết lượt sửa mà chỉ còn lỗi thời lượng thì `generateValidated` trả `degraded: true` và bước script vẫn lưu `script.json` (người dùng tự sửa), kèm lỗi đó trong `warnings`. Lỗi schema thì không có `soft`, nên `InvalidOutput` được ném và không ghi file.

- [ ] **Step 1:** Viết test schema:
  - `parses vi-moon.brief.json`
  - `rejects claim pointing to unknown shot`: path `claims.0.shot`.
  - `rejects duplicate script shot id`
  - `normalizes NFD narration`
- [ ] **Step 2:** Viết test prompt và step:
  - `renderPrompt fills vars and splits system and prompt`
  - `renderPrompt throws on missing var`
  - `wordBudget(60)` bằng `{ words: 204, shots: 8 }`.
  - `script step writes script.json`: fake trả script hợp lệ dài khoảng 60 s, file được ghi và `seconds` nằm trong `48..66`.
  - `overlong script triggers repair with cut hint`: lần 1 dài khoảng 90 s, lần 2 hợp lệ. Prompt lần 2 chứa `cắt bớt`.
  - `duration-only failure after max repairs still saves with warning`
  - `existing script.json is backed up to history`
  - `script prompt stays under 6000 chars`
  - `project id with ../ is rejected`
- [ ] **Step 3:** Chạy, kỳ vọng FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy, kỳ vọng PASS.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): brief and script schemas, script step`

### Task 11: Bước `storyboard`

Để giảm việc cho model local, model không sinh lại `meta`, `style`, `voice`, `music` hay lời thoại. Model chỉ sinh phần hình của từng shot. Code ghép phần đó với brief và script thành `TimelineJob`, rồi gọi `checkJob`. Vì thứ tự shot không đổi, path lỗi của `checkJob` (`shots.N.layers.M…`) khớp với output của model.

**Files:**
- Create: `studio/packages/llm/src/steps/storyboard.ts`, `prompts/storyboard.md`
- Test: `studio/packages/llm/test/storyboard.test.ts`

**Interfaces:**
- Consumes: `catalog()`, `checkJob`, `warningsToIssues`, `parseScript`, `parseBrief`, `generateValidated`.
- Produces:
  - `StoryboardOutSchema` (zod): `{ shots: { id: string; camera?; transition?; captions?; layers: Layer[]; sfx?; hold?; minSeconds? }[] }`. Các trường con dùng lại schema của Phase 1. `layers[].component` là `z.string()`, không phải enum, để lỗi tên component đi qua `checkJob` kèm danh sách gợi ý.
  - `compactCatalog(): string`: mỗi component một dòng, dạng `planet: <description>. params: x 0..1, y 0..1, r 0..1, color "#hex", label? ≤24, bands? 0..6. ví dụ: {...}`. Dòng này sinh tự động từ `catalog()`.
  - `numberedNarration(narration: string): string`: dạng `0:Mỗi 1:năm 2:Mặt 3:Trăng …`, dùng `words()` của Phase 1.
  - `mergeStoryboard(brief, script, out): unknown`: ghép thành job thô `{ version:1, kind:'timeline', meta:{ title, lang:'vi', aspect, fps:30, targetSeconds }, style, voice, music: brief.music ?? {mode:'procedural', bpm:100}, shots }`. Mỗi shot lấy `id` và `narration` từ script theo đúng thứ tự.
  - `runStoryboardStep(ctx: { router; llm; id; provider?; aspect?: Aspect }): Promise<{ provider; attempts; warnings: Issue[] }>`. `aspect` ghi đè `brief.aspect` (dùng khi đổi aspect).

Quy tắc validate:
- `out.shots.length` phải bằng số shot của script, và `out.shots[i].id` phải bằng `script.shots[i].id`. Sai thì lỗi `shots: phải có đúng <n> shot theo thứ tự <id,…>` hoặc `shots.N.id: phải là "<id>"`.
- `checkJob(mergeStoryboard(...))`. Lỗi được trả về cho model.
- Warning `out-of-safe-area` và `overlap` được đổi thành lỗi bằng `warningsToIssues`, để model sửa bố cục. Warning `overrun`/`underrun` không đổi thành lỗi, vì storyboard không được sửa lời thoại.
- Khi `checkJob` ok nhưng còn lỗi QA bố cục, validate trả `{ ok: false, errors, soft: { value: job } }`. Hết lượt sửa thì vẫn ghi `timeline.json` và trả các lỗi đó trong `warnings`. Lỗi schema hay component không có `soft`, nên ném `InvalidOutput`.
- `Warning.shot` của Phase 1 là **id** của shot, không phải index. `warningsToIssues` tra index theo id trước khi dựng path.
- `jsonSchema` gửi cho provider là `z.toJSONSchema(StoryboardOutSchema)`, không phải `jobJsonSchema()`, cho gọn hơn với grammar của llama.cpp.

Nội dung `prompts/storyboard.md`: system nêu luật: tọa độ 0..1, `cue` chỉ là `{"word":n}` theo số thứ tự trong lời thoại đã đánh số hoặc `{"at":f}` với f từ 0 tới 1, không bao giờ ghi giây; chỉ dùng component trong danh sách; mỗi shot có một `background` ở `depth` âm; chữ nằm trong vùng an toàn của aspect. Prompt có `{{aspect}}`, `{{safeArea}}` (đổi ra tỉ lệ 0..1 từ `safeArea()`), `{{style}}`, `{{catalog}}`, `{{shots}}` (mỗi shot: id và lời thoại đã đánh số).

- [ ] **Step 1:** Viết test:
  - `merge keeps narration and ids from script`
  - `numberedNarration` của `"Mặt Trăng xa dần."` bằng `"0:Mặt 1:Trăng 2:xa 3:dần."`.
  - `valid storyboard writes timeline.json that passes checkJob`
  - `invented component is sent back with catalog names`: lần 1 dùng `rocket`, lần 2 hợp lệ. Prompt lần 2 chứa `shots.0.layers.1.component` và `planet`.
  - `cue word beyond narration is repaired`: path `shots.0.layers.1.enter.cue.word`.
  - `wrong shot count is rejected`
  - `safe-area overflow becomes repair error, saved with warning after max repairs`
  - `aspect override changes meta.aspect`
  - `storyboard prompt for vi-moon stays under 16000 chars`
  - `storyboard jsonSchema has no oneOf on kind`: schema gửi đi là của `StoryboardOutSchema`.
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): storyboard step`

### Task 12: Bước `revise-shot`

**Files:**
- Create: `studio/packages/llm/src/steps/revise.ts`, `prompts/revise-shot.md`
- Test: `studio/packages/llm/test/revise.test.ts`

**Interfaces:**
- Consumes: `checkJob`, `warningsToIssues`, `compactCatalog`, `numberedNarration`, `generateValidated`.
- Produces: `runReviseStep(ctx: { router; llm; id; shotId: string; instruction: string; provider? }): Promise<{ provider; attempts; warnings: Issue[]; narrationChanged: boolean }>`

Quy tắc:
- Đọc `timeline.json` hiện tại và chạy `checkJob`. Nếu file đang sai schema thì từ chối, in lỗi, không gọi LLM. Shot không tồn tại thì lỗi `Unknown shot: <id>`.
- Prompt gồm: shot hiện tại (JSON), lời thoại đã đánh số, chỉ dẫn của người dùng (`instruction`, tối đa 1000 ký tự), các warning QA của riêng shot đó, `compactCatalog()`, aspect và vùng an toàn. Không gửi các shot khác.
- Output là một `Shot` của Phase 1. Model được đổi `narration` nếu chỉ dẫn yêu cầu. `id` bị ép bằng `shotId`.
- Validate: thay shot đó vào bản sao của job rồi `checkJob` toàn bộ job. Lỗi có path theo đúng index của shot trong job thật (`shots.<index>…`), nhưng prompt sửa lỗi ghi rõ "shot đang sửa là shots.<index>". Warning bố cục của riêng shot đó được đổi thành lỗi.
- Chỉ shot đó thay đổi. Các shot khác phải giống hệt trước (so sánh deep-equal).
- `narrationChanged` để CLI nhắc người dùng tạo lại giọng cho shot này (Phase 2).

- [ ] **Step 1:** Viết test:
  - `only target shot changes`
  - `id is forced to shotId`
  - `qa warnings of the shot are included in prompt`
  - `invalid current timeline refuses without calling provider`: fake có `calls.length === 0`.
  - `unknown shot id throws`
  - `narrationChanged true when model rewrites narration`
  - `prompt does not contain other shots' narration`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy, kỳ vọng PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): revise single shot step`

### Task 13: Lệnh CLI và kiểm tra thủ công với 3 provider

**Files:**
- Modify: `studio/packages/cli/src/main.ts`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `studio/.gitignore` (thêm `studio.config.json`, `projects/` nếu Phase 1 chưa có)
- Create: `docs/superpowers/plans/phase3-manual-checklist.md`
- Test: `studio/packages/cli/test/llm-cli.int.test.ts`

**Interfaces:**
- Consumes: `loadConfig`, `createProviders`, `createRouter`, `jsonlLogger`, `runScriptStep`, `runStoryboardStep`, `runReviseStep`, `parseBrief`, `projectPaths`.
- Produces các lệnh (`npm run studio -- <lệnh>`), vẫn dùng `node:util` `parseArgs`:
  - `new <project> --brief <brief.json>`: validate brief rồi tạo `projects/<id>/brief.json`. Project đã có thì exit 1.
  - `script <project> [--provider claude-code|codex|local] [--no-fallback]`
  - `storyboard <project> [--provider x] [--aspect 16:9|9:16|1:1] [--no-fallback]`
  - `revise <project> <shotId> "<chỉ dẫn>" [--provider x] [--no-fallback]`
  - Mọi lệnh LLM in: provider đã dùng, số lần thử, thời gian, đường dẫn file đã ghi, và các warning. Exit 0 khi đã ghi file (kể cả còn warning). Exit 1 khi gặp `InvalidOutput`. Exit 2 khi mọi provider đều lỗi quota hoặc transport. Bắt `SIGINT`, gọi `abort()` trên `AbortController` đã truyền vào bước đang chạy (Task 3 kill process group), rồi thoát với code 130.
  - Biến môi trường `STUDIO_FAKE_LLM=<file.json>` thay mọi provider bằng `fakeProvider` đọc kịch bản output từ file, chỉ dùng cho test tích hợp.

- [ ] **Step 1:** Viết test tích hợp (dùng `STUDIO_FAKE_LLM`, `projectsDir` trỏ vào thư mục tạm):
  - `new then script then storyboard produces timeline that validate accepts`: sau đó chạy `studio validate projects/<id>/timeline.json`, exit 0.
  - `new refuses existing project`
  - `storyboard without script exits 1 with hint to run script first`
  - `revise changes only one shot`
  - `all providers quota exits 2 and llm-log has one line per provider`
  - `invalid output exits 1 and prints last error paths`
  - `SIGINT during a hanging fake CLI exits 130 and leaves no child process`
- [ ] **Step 2:** Chạy, kỳ vọng FAIL.
- [ ] **Step 3:** Cài đặt. Cập nhật `README.md`, `AGENTS.md` và `CLAUDE.md` (cùng nội dung) với các lệnh mới và cách cấu hình mục `llm`.
- [ ] **Step 4:** Chạy toàn bộ `npm test`. Expected: tất cả PASS.
- [ ] **Step 5:** Viết `phase3-manual-checklist.md` rồi chạy từng mục trên máy thật. Đánh dấu kết quả ngay trong file:
  - Với mỗi provider (`claude-code`, `codex`, `local`): `studio new moon --brief examples/vi-moon.brief.json` (đổi tên project cho từng provider), `studio script <p> --provider <x> --no-fallback`, `studio storyboard <p> --provider <x> --no-fallback`, `studio validate`, `studio preview` rồi xem bằng mắt. Ghi số lần thử, thời gian, token từ `llm-log.jsonl`.
  - Kiểm lại `local.schemaMode` bằng schema thật của Phase 3 (`scriptJsonSchema()`, schema của `StoryboardOutSchema` và của `Shot`), vì spike Step 6 chạy trước khi có các schema này. Nếu grammar của llama.cpp từ chối thì đổi `schemaMode` và ghi lại vào spike-notes.
  - `studio storyboard <p> --aspect 9:16` với provider `local`. QA không còn `out-of-safe-area`, hoặc warning được in rõ.
  - `studio revise <p> <shot> "thêm nhãn Mặt Trăng bên phải"` với từng provider.
  - Fallback thật: sửa tạm `llm.providers.claude-code.bin` thành một đường dẫn không có. Chạy `script` thì thấy log chuyển sang `codex`.
  - Timeout thật: đặt `timeouts.script = 2000` với provider `local`. Lệnh thoát với `TransportError timeout`, `ps` không còn tiến trình con.
  - Kiểm tra dữ liệu: trong lúc chạy `local`, xem log của `llama-server` hoặc `lsof -i` để chắc chỉ có kết nối tới `baseUrl`.
  - Khi hết quota thật lần sau: kiểm tra `QuotaError` được nhận diện và ghi đúng `kind: 'quota'` trong log. Nếu không, cập nhật `quotaPatterns` và spike-notes.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): llm cli commands`

---

## Hoàn thành Phase 3 khi

- `npm test` pass toàn bộ trên host, kể cả test của Phase 1.
- Từ `examples/vi-moon.brief.json`, mỗi provider `claude-code`, `codex`, `local` (chạy với `--no-fallback`) đều cho ra `timeline.json` mà `studio validate` chấp nhận, và `studio preview` hiển thị được.
- Hết quota (thật hoặc giả lập) thì router tự chuyển provider, và `llm-log.jsonl` ghi đủ các lần thử.
- `studio revise` chỉ đổi đúng một shot.
- `spike-notes.md` có mục Phase 3 với cờ CLI và stderr quota thật. `studio.config.example.json` khớp với spike.
