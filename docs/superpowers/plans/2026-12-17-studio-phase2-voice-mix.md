# Studio Phase 2: giọng đọc và mix, kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Mục tiêu:** Người dùng chạy `studio voice <project>` để tạo giọng clone theo từng shot, mở `studio preview <project>` để xem hình khớp với giọng thật, chạy `studio mix <project>` để ra `mix.wav` (giọng, nhạc, SFX, ducking), rồi `studio render <project>` ra MP4 có tiếng.

**Kiến trúc:** Phase này thêm ba package vào npm workspaces trong `studio/`, vẫn chạy thẳng trên host.
- `project` là thư mục project (`projects/<id>/`) và file cấu hình local `studio.config.json`.
- `voice` gồm ba adapter TTS (`command`, `http`, `file`), bước chuẩn hóa bằng ffmpeg, cache theo shot và mốc từ. Phase 2b thêm align bằng whisper.cpp.
- `audio` là bản port TypeScript của `skills/kutzergast/assets/studio/mix.cjs`: nhạc procedural, SFX tổng hợp, ducking, loudnorm cuối.

Các package của Phase 1 được sửa ở đúng ba chỗ. `core` có thêm `fitWords`. `preview` phục vụ file giọng và dùng `AudioContext` làm đồng hồ. `cli` có thêm lệnh `voice` và `mix`, và các lệnh cũ nhận được thư mục project. Hàm `resolve(job, timings, audio?)` và `render(resolved, { audio })` của Phase 1 giữ nguyên chữ ký. Phase 2 chỉ truyền mốc thật và file âm thanh vào đó.

**Tech Stack:** Node 22.12+, TypeScript 5, zod 4, vitest 3, ffmpeg/ffprobe (có `loudnorm`, `silencedetect`), Chrome hệ thống qua `puppeteer-core` `25.19.0`, Web Audio API. Phase 2b: whisper.cpp (binary `whisper-cli`, chạy Metal), không bắt buộc. Không thêm dependency npm mới. HTTP client dùng `fetch` có sẵn của Node.

**Spec:** `docs/superpowers/specs/2026-12-17-studio-design.md` (§5.4, §6, §7). Plan Phase 1: `docs/superpowers/plans/2026-12-17-studio-phase1-core-render.md`.

## Global Constraints

- Chạy trên host, không dùng Docker. Lệnh chuẩn: `cd studio && npm install`, `npm test`, `npm run studio -- <lệnh>`.
- Mọi Global Constraints của Phase 1 vẫn áp dụng: `lang` chỉ nhận `"vi"`, chuỗi chuẩn hóa NFC, LLM không ghi giây, code port giữ comment gốc và thêm dòng `// ported from skills/kutzergast/assets/studio/<file>`.
- Âm thanh nội bộ luôn là 48 kHz, stereo, PCM 16 bit (`SR = 48000`).
- Chuẩn hóa giọng từng shot, chép nguyên từ `voice.cjs`: `-af highpass=f=65,loudnorm=I=-17:TP=-2:LRA=9 -ar 48000 -ac 2`.
- Loudnorm cuối của mix, chép nguyên từ `mix.cjs`: `loudnorm=I=-14.5:TP=-1.5:LRA=14`.
- Ngưỡng phát hiện khoảng lặng: `silencedetect=noise=-40dB:d=0.1`. Đệm giữ lại trước và sau đoạn có tiếng: 0.08 s.
- Tên file giọng: `voice/<shot>-<hash12>.wav` và `voice/<shot>-<hash12>.words.json`, với `hash12` là 12 ký tự hex đầu của sha1.
- Giọng clone là dữ liệu sinh trắc. Không commit file wav, `words.json`, `mix.wav`, `studio.config.json`. Preset `http` chỉ được trỏ tới host loopback hoặc mạng nội bộ, trừ khi preset ghi rõ `"allowRemote": true`. Không có telemetry, không gửi file giọng đi đâu khác.
- Không gọi shell khi chạy TTS. Dùng `spawn(cmd[0], args, { shell: false })`.
- Mọi file đích (wav cache, `words.json`, `mix.wav`) được ghi ra file tạm `.tmp-*` trong cùng thư mục rồi `rename`. Không bao giờ để lại file dở ở tên đích.
- Các bước commit chỉ thực hiện khi người dùng cho phép rõ ràng. Message dạng `feat(studio): ...`, không có dòng attribution.

## Review Focus

1. **Server TTS chết hoặc treo giữa chừng.** Các shot đã xong vẫn nằm trong cache. Không có wav dở trong `voice/`. Lỗi ghi rõ shot nào hỏng và shot nào đã xong. Chạy lại lệnh thì chỉ tạo tiếp các shot còn thiếu. (Task 3, Task 5)
2. **Lời thoại có ngoặc kép, xuống dòng, hoặc chứa chính chuỗi `{text}`/`{out}`.** Văn bản tới TTS nguyên vẹn qua cả ba đường: file text, phần tử argv, JSON body. Placeholder chỉ được thay một lượt, nên chuỗi `{out}` nằm trong lời thoại không bị thay tiếp. (Task 3)
3. **File giọng dài hoặc ngắn hơn ước lượng nhiều.** Độ dài shot đi theo giọng thật, các cue `{word:n}` dịch theo. Giọng của shot này không chồng lên shot sau. CLI in cảnh báo khi tỉ lệ thật/ước lượng nằm ngoài khoảng 0.6–1.6. (Task 4, Task 5)
4. **Wav im lặng hoàn toàn hoặc gần như im lặng.** Báo lỗi `Silent voice for shot <id>`, không ghi vào cache, không để player phát một file câm. (Task 2, Task 5)
5. **Tua player trong lúc đang phát.** Không có hai bản giọng chồng nhau. Giọng phát tiếp đúng vị trí mới (lệch không quá một frame). Hình vẫn đọc `t` từ `ctx.currentTime`. (Task 7)

---

## Cấu trúc file

```
studio/
  studio.config.example.json                    mẫu cấu hình, có commit
  packages/project/src/{paths.ts,config.ts,index.ts}
  packages/voice/src/{ffmpeg.ts,normalize.ts,adapters.ts,cache.ts,align.ts,index.ts}
  packages/voice/test/fixtures/fake-tts.mjs
  packages/audio/src/{pcm.ts,score.ts,sfx.ts,duck.ts,mix.ts,stale.ts,index.ts}
  packages/core/src/words.ts                     (sửa: thêm fitWords)
  packages/preview/src/{server.ts,player.ts,player.html,clock.ts}   (sửa server/player, thêm clock)
  packages/renderer/src/chrome.ts                (sửa: tùy chọn autoplay)
  packages/cli/src/main.ts                       (sửa: voice, mix, nhận thư mục project)
  examples/vi-moon/timeline.json                 project mẫu (copy từ vi-moon.timeline.json)
projects/                                        gitignored, nằm trong studio/
```

---

### Task 1: Spike, thư mục project và cấu hình giọng

**Files:**
- Create: `studio/packages/project/src/paths.ts`, `config.ts`, `index.ts`, `studio/studio.config.example.json`, `studio/examples/vi-moon/timeline.json`
- Modify: `studio/.gitignore` (bảo đảm có `studio.config.json`, `projects/`, `**/voice/`, `**/mix.wav`, `**/*.words.json`)
- Test: `studio/packages/project/test/config.test.ts`, `paths.test.ts`

**Interfaces:**
- Consumes: `parseJob`, `TimelineJob` (Phase 1 Task 2).
- Produces:
  - `type Project = { dir: string; id: string; timelinePath: string; voiceDir: string; sfxDir: string; mixPath: string; outDir: string }`
  - `openProject(arg: string): Project`. `arg` là thư mục chứa `timeline.json`, hoặc chính đường dẫn tới một file JSON. Với file JSON, `dir` là thư mục cha và `id` là tên file bỏ đuôi. Thiếu file thì ném `Not a project: <arg> (missing timeline.json)`. Hàm không tạo thư mục. Hàm `ensureDirs(p: Project): void` tạo `voice/`, `out/`.
  - `type VoicePreset` (zod, `discriminatedUnion('type')`):
    - `{ type: 'command'; cmd: string[]; cwd?: string; env?: Record<string,string>; timeoutMs?: number; outExt?: string }`. `cmd` có ít nhất 1 phần tử. Ít nhất một phần tử chứa `{out}`. Ít nhất một phần tử chứa `{textFile}` hoặc `{text}`. `timeoutMs` từ 1000 tới 900000, mặc định 180000. `outExt` khớp `/^[a-z0-9]{2,4}$/`, mặc định `wav`.
    - `{ type: 'http'; url: string; method?: 'POST' | 'PUT'; headers?: Record<string,string>; body: unknown; timeoutMs?: number; allowRemote?: boolean }`. `body` phải chứa ít nhất một giá trị chuỗi có `{text}`.
    - `{ type: 'file'; dir: string }`. `dir` tính tương đối từ thư mục project.
  - `type StudioConfig = { voices: Record<string, VoicePreset>; align?: { whisper?: { bin: string; model: string; minMatch?: number } } }`
  - `loadConfig(file?: string): StudioConfig`. Thứ tự tìm: tham số, `process.env.STUDIO_CONFIG`, `studio/studio.config.json`. Thiếu file thì ném `Missing studio.config.json. Copy studio.config.example.json and edit it`. Lỗi schema trả về kèm path dạng `voices.giong-toi.cmd`.
  - `getPreset(cfg: StudioConfig, name: string): VoicePreset`. Không có thì ném `Unknown voice preset: <name>`.
  - `isPrivateHost(url: string): boolean`. Trả true với `localhost`, `127.0.0.0/8`, `::1`, `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, tên kết thúc `.local` hoặc `.lan`. Schema từ chối preset `http` có host công khai mà không có `allowRemote: true`, thông báo `voices.<name>.url: public host; voice data would leave this network`.

`studio.config.example.json` có ba preset mẫu, giống ví dụ ở spec §7: `giong-toi` (`command`), `giong-toi-http` (`http`, `192.168.1.20`), `thu-am` (`file`, `dir: "takes"`). Đường dẫn trong mẫu là chỗ giữ chỗ, có chú thích trong README.

- [ ] **Step 0 (spike):** Chạy model TTS clone của người dùng bằng lệnh tay với một câu tiếng Việt khoảng 15 từ. Ghi vào `docs/superpowers/specs/spike-notes.md`: lệnh đầy đủ, thời gian tạo một câu, định dạng và sample rate file ra, tool có nhận file text UTF-8 không. Chạy `ffmpeg -i <file> -af silencedetect=noise=-40dB:d=0.1 -f null -` trên file đó. Ghi các dòng `silence_start`/`silence_end` và đánh giá ngưỡng −40 dB có hợp với độ ồn nền của model không. Nếu không hợp thì sửa hằng số ở Global Constraints trước khi làm Task 2.
- [ ] **Step 1:** Viết test:
  - `openProject accepts a directory with timeline.json`: `id` bằng tên thư mục, `voiceDir` bằng `<dir>/voice`.
  - `openProject accepts a json file path`
  - `openProject rejects a directory without timeline.json`: message chứa `missing timeline.json`.
  - `loads example config`: `loadConfig('studio.config.example.json')` ok, có đủ 3 preset.
  - `rejects command preset without {out}`: path `voices.x.cmd`.
  - `rejects http preset without {text} in body`
  - `rejects public http host without allowRemote`: `https://api.example.com/tts` bị từ chối; thêm `allowRemote: true` thì nhận.
  - `accepts private hosts`: `http://192.168.1.20:7860/tts`, `http://localhost:5000`, `http://studio.local/tts` đều nhận.
  - `missing config gives copy hint`
- [ ] **Step 2:** Chạy `cd studio && npx vitest run packages/project`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Copy `examples/vi-moon.timeline.json` thành `examples/vi-moon/timeline.json`, đặt `voice.preset` là `giong-toi`.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Chạy `git status --porcelain studio/studio.config.json` sau khi tạo một file config thật. Expected: không in gì (file đã bị ignore).
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): project folders and voice config`

### Task 2: Chuẩn hóa giọng bằng ffmpeg và phát hiện đoạn có tiếng

**Files:**
- Create: `studio/packages/voice/src/ffmpeg.ts`, `normalize.ts`
- Test: `studio/packages/voice/test/normalize.test.ts`

**Interfaces:**
- Produces:
  - `parseSilence(stderr: string, duration: number): { start: number; end: number } | null`. Hàm thuần. Đọc các dòng `silence_start: x` và `silence_end: y`. Trả đoạn có tiếng đầu tiên tới cuối cùng. Nếu một khoảng lặng phủ cả file (hoặc không còn đoạn có tiếng nào dài hơn 0.05 s) thì trả `null`. `silence_start` không có `silence_end` đi kèm nghĩa là lặng tới hết file.
  - `probeDuration(file: string): Promise<number>`, dùng `ffprobe -show_entries format=duration`.
  - `normalizeVoice(src: string, out: string): Promise<{ duration: number; speech: { start: number; end: number } }>`. Các bước:
    1. Giải mã `src` (định dạng bất kỳ ffmpeg đọc được) qua filter chuẩn hóa ở Global Constraints, ra file tạm.
    2. Chạy `silencedetect` trên file tạm, gọi `parseSilence`. Kết quả `null` thì ném `Silent voice`.
    3. Cắt bằng `atrim=start=max(0,s−0.08):end=min(d,e+0.08)`, rồi ghi wav PCM 16 bit ra `out` qua đường tạm rồi rename.
    4. Trả `duration` của file đã cắt và `speech` tính theo file đã cắt. Vậy `speech.start ≈ 0.08`, `speech.end ≈ duration − 0.08`.
  - Thời lượng sau khi cắt nhỏ hơn 0.2 s hoặc lớn hơn 120 s thì ném `Check voice duration <x>s`.

Fixture tạo bằng ffmpeg lavfi ngay trong test, không commit file âm thanh: `anullsrc` 0.5 s, nối `sine=f=220:d=1.5` (âm lượng 0.5), nối `anullsrc` 0.7 s.

- [ ] **Step 1:** Viết test:
  - `parseSilence finds speech between leading and trailing silence`: stderr có `silence_end: 0.5` và `silence_start: 2.0`, duration 2.7, kết quả `{start:0.5, end:2.0}`.
  - `parseSilence returns null when silence covers the file`: `silence_start: 0` không có `silence_end`.
  - `parseSilence with no silence returns whole file`
  - `normalizeVoice trims to speech plus 0.08 s pad`: với fixture trên, `duration` nằm trong `1.66 ± 0.03`, `speech.start` trong `0.08 ± 0.02`.
  - `normalizeVoice output is 48 kHz stereo s16`: ffprobe cho `sample_rate=48000`, `channels=2`, `codec_name=pcm_s16le`.
  - `normalizeVoice accepts mp3 input`
  - `normalizeVoice rejects pure silence`: `anullsrc` 2 s, ném lỗi chứa `Silent voice`, không có file `out`.
  - `normalizeVoice leaves no temp file on failure`: sau lỗi, thư mục chỉ còn file nguồn.
- [ ] **Step 2:** Chạy `npx vitest run packages/voice/test/normalize.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt. Gọi ffmpeg bằng `execFile`, không qua shell, luôn có `-nostdin -v error` (riêng lượt `silencedetect` dùng `-v info` để đọc stderr).
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): voice normalization and speech window`

### Task 3: Adapter giọng `command`, `http`, `file`

**Files:**
- Create: `studio/packages/voice/src/adapters.ts`, `studio/packages/voice/test/fixtures/fake-tts.mjs`
- Test: `studio/packages/voice/test/adapters.test.ts`

**Interfaces:**
- Consumes: `VoicePreset` (Task 1).
- Produces:
  - `type SynthRequest = { shot: string; text: string; out: string }`. `out` là đường dẫn file thô, định dạng tùy model. Task 2 chuẩn hóa sau.
  - `interface VoiceAdapter { synth(req: SynthRequest, signal?: AbortSignal): Promise<void> }`. Spec §7 viết `synth(text, outWav, preset)`. Ở đây thêm `shot` vì adapter `file` cần nó để tìm bản thu, còn `preset` được gắn lúc tạo adapter.
  - `makeAdapter(preset: VoicePreset, ctx: { projectDir: string }): VoiceAdapter`
  - `fillArgs(args: string[], vars: Record<string,string>): string[]`. Hàm thuần, thay `{textFile}`, `{out}`, `{text}` trong từng phần tử bằng **một lượt quét** (`replace(/\{(textFile|out|text)\}/g, ...)`). Giá trị đã thay không bị quét lại.
  - `fillBody(body: unknown, text: string): unknown`. Hàm thuần, duyệt sâu object/array đã parse, thay `{text}` bên trong các giá trị chuỗi, giữ nguyên key và các kiểu khác.
  - `class TtsError extends Error { shot: string; kind: 'timeout' | 'exit' | 'http' | 'no-audio' | 'missing-take' }`

Hành vi:
- `command`: ghi `text` (NFC, UTF-8, không thêm ký tự nào) ra `<tmp>/text.txt`. Chạy `spawn(cmd[0], fillArgs(cmd.slice(1)), { cwd, env: {...process.env, ...env}, shell: false })`. Hết `timeoutMs` thì gửi SIGTERM, sau 2 s gửi SIGKILL, ném `TtsError('timeout')` với message `TTS timeout after <ms> ms (shot <id>)`. Exit khác 0 thì ném `TtsError('exit')` kèm 20 dòng stderr cuối. Exit 0 mà `out` không tồn tại hoặc rỗng thì ném `TtsError('no-audio')`.
- `http`: `fetch(url, { method: method ?? 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(fillBody(body, text)), signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) })`. Status không phải 2xx thì ném `TtsError('http')` kèm status và 200 ký tự đầu của body. Content-type bắt đầu bằng `application/json` hoặc `text/` thì ném `TtsError('http')` với message `TTS server returned <ct>, expected audio bytes`. Body rỗng thì ném `no-audio`. Còn lại ghi nguyên bytes ra `out`.
- `file`: tìm `<projectDir>/<dir>/<shot>.{wav,flac,m4a,mp3}` theo đúng thứ tự đó, rồi copy ra `out`. Không thấy thì ném `TtsError('missing-take')` với message `No recording for shot <id> in <dir>`.

`fake-tts.mjs` (fixture, Node thuần): nhận `--text-file f --out o [--mode ok|hang|fail|empty] [--log l]`. Chế độ `ok` ghi tham số và nội dung text vào `l` dạng JSON, rồi dùng ffmpeg tạo sine dài `0.25 s × số từ` vào `o`. `hang` ngủ mãi. `fail` in `boom` ra stderr rồi exit 3. `empty` exit 0 mà không ghi gì.

- [ ] **Step 1:** Viết test:
  - `fillArgs replaces placeholders once`: `fillArgs(['--t','{text}','--o','{out}'], {text:'a {out} b', out:'/x.wav'})` bằng `['--t','a {out} b','--o','/x.wav']`.
  - `fillBody replaces inside string values only`: `fillBody({text:'{text}', n:1, nested:[{p:'say: {text}'}]}, 'Anh "A"')` cho `text === 'Anh "A"'`, `n === 1`, `nested[0].p === 'say: Anh "A"'`.
  - `command adapter passes quotes and newlines intact`: text `Anh nói "xin chào"\nrồi đi.`, file log có `text` đúng từng byte, file ra tồn tại.
  - `command adapter times out`: chế độ `hang`, `timeoutMs: 1000`, ném `TtsError` với `kind === 'timeout'` trong vòng 4 s, tiến trình fake không còn sống.
  - `command adapter reports exit code and stderr`: chế độ `fail`, message chứa `boom`.
  - `command adapter rejects empty output`: `kind === 'no-audio'`.
  - `http adapter sends parsed JSON with text`: server `node:http` ở 127.0.0.1 ghi lại body và trả bytes wav. Body nhận được parse ra `{ text: 'Anh nói "xin chào"\nrồi đi.', speaker: 'kien' }`.
  - `http adapter rejects JSON error response`: server trả `200` với `application/json`, message chứa `expected audio bytes`.
  - `http adapter maps 500 to TtsError http`
  - `http adapter aborts on dead server`: server nhận kết nối rồi không trả lời, `timeoutMs: 1000`, ném lỗi trong vòng 3 s.
  - `file adapter copies take by shot id`, `file adapter reports missing take`.
- [ ] **Step 2:** Chạy `npx vitest run packages/voice/test/adapters.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): command, http and file voice adapters`

### Task 4: Kéo giãn mốc từ theo đoạn có tiếng

**Files:**
- Modify: `studio/packages/core/src/words.ts`, `studio/packages/core/src/index.ts`
- Test: `studio/packages/core/test/fit.test.ts`

**Interfaces:**
- Consumes: `WordTiming`, `estimateWords`, `resolve` (Phase 1 Task 3).
- Produces:
  - `fitWords(est: WordTiming[], speech: { start: number; end: number }): WordTiming[]`. Ánh xạ tuyến tính đoạn `[est[0].s, est.at(-1).e]` sang `[speech.start, speech.end]`. Mọi `s` và `e` dùng cùng một phép biến đổi, nên khoảng nghỉ sau dấu câu cũng giãn theo tỉ lệ. Số phần tử và trường `w` giữ nguyên. Mảng rỗng trả mảng rỗng. Kết quả không âm và không giảm.

Mốc từ trong `words.json` tính theo giây từ đầu file wav đã cắt. Vì `resolve` của Phase 1 đặt wav tại `start` của shot và tính độ dài shot bằng `(từ cuối).e + 0.35`, phần đệm cuối 0.08 s của wav luôn nằm gọn trong shot. Giọng của shot này không chồng lên shot sau.

- [ ] **Step 1:** Viết test:
  - `fitWords stretches estimate to speech window`: `est = estimateWords("Mặt Trăng xa dần.")` (cuối ở ≈ 1.0), `speech = {start: 0.08, end: 2.08}`. Kết quả `[0].s === 0.08`, `[3].e ≈ 2.08`, `[1].s ≈ 0.08 + 2·est[1].s` (sai số 0.001).
  - `fitWords keeps word count and text`
  - `fitWords of empty is empty`
  - `fitWords is monotonic`: mọi `e ≥ s` và `s[i+1] ≥ e[i]`.
  - `resolve with fitted timings moves cues`: job 2 shot. Shot 1 có giọng thật dài gấp đôi ước lượng. `enterAt` của layer `{word:2}` ở shot 2 lệch đúng bằng phần shot 1 dài thêm. `audio[1].at === shots[1].start`.
  - `voice audio never overlaps next shot`: với mọi shot, `audio.at + duration ≤ shot.end` khi `duration = speech.end + 0.08`.
- [ ] **Step 2:** Chạy `npx vitest run packages/core/test/fit.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại cả `packages/core`. Expected: PASS, test cũ của Phase 1 vẫn pass.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): fit estimated word timings to real speech`

### Task 5: Cache giọng theo shot và nạp mốc thật

**Files:**
- Create: `studio/packages/voice/src/cache.ts`, `index.ts`
- Test: `studio/packages/voice/test/cache.test.ts`

**Interfaces:**
- Consumes: `Project`, `StudioConfig`, `getPreset` (Task 1), `normalizeVoice` (Task 2), `makeAdapter` (Task 3), `fitWords`, `estimateWords`, `words` (Task 4, Phase 1).
- Produces:
  - `VOICE_CACHE_VERSION = 1`. Tăng số này khi đổi filter chuẩn hóa hoặc cách cắt, để mọi cache cũ tự hết hạn.
  - `voiceKey(text: string, preset: VoicePreset, presetName: string, source?: { size: number; mtimeMs: number }): string`. Bằng `sha1(JSON.stringify({ v: VOICE_CACHE_VERSION, text: text.normalize('NFC'), presetName, preset, source }))`, lấy 12 ký tự hex đầu. `source` chỉ dùng cho adapter `file`, để thay bản thu thì cache hết hạn.
  - `type WordsFile = { version: 1; shot: string; text: string; preset: string; key: string; duration: number; speech: { start: number; end: number }; source: 'estimate' | 'whisper'; words: WordTiming[] }`
  - `type VoiceReport = { made: string[]; cached: string[]; skipped: string[]; removed: string[]; ratios: { shot: string; actual: number; estimate: number; ratio: number }[] }`
  - `class VoiceError extends Error { shot: string; done: string[]; cause: unknown }`
  - `synthVoices(project: Project, job: TimelineJob, cfg: StudioConfig, opts?: { shot?: string; force?: boolean; signal?: AbortSignal; onProgress?: (e: { shot: string; state: 'cached' | 'making' | 'made' }) => void }): Promise<VoiceReport>`
  - `loadVoice(project: Project, job: TimelineJob): { timings: Record<string, WordTiming[]>; audio: Record<string, string>; missing: string[] }`. Không cần `studio.config.json`. Hàm tìm `voice/<shot>-*.words.json` có `text` bằng narration (NFC), `preset` bằng `job.voice.preset`, và số từ bằng `words(narration).length`. Shot không có file khớp thì dùng `estimateWords` và nằm trong `missing`. Shot có narration rỗng không có trong `missing`.

Quy tắc của `synthVoices`:
- Chạy tuần tự từng shot có narration khác rỗng. Có `opts.shot` thì chỉ chạy shot đó. Id không tồn tại thì ném `Unknown shot: <id>`.
- Đã có cả `<shot>-<key>.wav` lẫn `<shot>-<key>.words.json` và không có `force` thì tính là `cached`.
- Tạo mới: adapter ghi `voice/.tmp-<shot>-<pid>.<outExt>`, `normalizeVoice` ghi `voice/.tmp-<shot>-<pid>.wav`, rồi `fitWords(estimateWords(text), speech)`. Rename wav trước, ghi `words.json` sau cùng (file này là dấu hoàn tất). Xóa file thô.
- Lỗi ở một shot: xóa mọi file `.tmp-*` của shot đó, dừng, ném `VoiceError` có `shot` và `done` (các shot đã `made` hoặc `cached`). Các shot đã xong vẫn nằm trong cache.
- Dọn file cũ sau khi chạy hết, không chạy khi có lỗi. Chạy đầy đủ thì xóa mọi `voice/<shot>-*.{wav,words.json}` và `.tmp-*` không thuộc tập key hiện tại, kể cả file của shot đã bị xóa khỏi timeline. Chạy với `--shot` thì chỉ dọn file cũ của shot đó. Chỉ xóa file khớp `/^[a-z0-9-]{1,40}-[0-9a-f]{12}\.(wav|words\.json)$/` hoặc `/^\.tmp-/`, không đụng file khác trong `voice/`.
- `wav` không có `words.json` đi kèm thì coi như chưa có và tạo lại.
- `ratio = actual / estimate`, với `actual = speech.end − speech.start` và `estimate = (từ cuối của estimateWords).e`.

Test dùng preset `command` trỏ tới `fake-tts.mjs` của Task 3. Một biến môi trường `FAKE_TTS_FAIL_ON=<shot>` cho fixture lỗi ở shot chỉ định.

- [ ] **Step 1:** Viết test:
  - `synthesizes every shot with narration`: project 3 shot, sau khi chạy có 3 cặp wav và `words.json`. `report.made` có 3 phần tử.
  - `second run is fully cached`: chạy lần hai thì `made` rỗng, `cached` có 3 phần tử, fixture không được gọi (file log không đổi).
  - `editing one narration remakes only that shot and removes its old files`: sửa shot 2, `made === ['shot-2']`, file cũ của shot 2 không còn.
  - `--shot limits work to one shot`, `--force remakes even when cached`.
  - `removed shot files are garbage collected`: xóa shot 3 khỏi timeline, chạy lại, file của shot 3 không còn. File `voice/notes.txt` do người dùng để vẫn còn.
  - `failure mid-run keeps finished shots and no temp files`: `FAKE_TTS_FAIL_ON=shot-2`. Ném `VoiceError` có `shot === 'shot-2'` và `done` gồm `shot-1`. `voice/` không có `.tmp-*` và không có file nào của shot 2. Bỏ biến môi trường rồi chạy lại thì `made === ['shot-2','shot-3']`, `cached === ['shot-1']`.
  - `silent take fails with shot id`: fixture tạo `anullsrc`, message chứa `Silent voice` và `shot-1`.
  - `changing preset JSON invalidates cache`
  - `file preset invalidates cache when the take changes`: ghi đè bản thu (đổi size), shot đó được tạo lại.
  - `loadVoice returns fitted timings and audio paths`: `audio['shot-1']` trỏ đúng file wav, `timings['shot-1'][0].s ≈ 0.08`.
  - `loadVoice falls back to estimate for stale narration`: sửa narration mà chưa chạy `voice`, shot đó nằm trong `missing` và timings bằng `estimateWords`.
  - `ratio reports long take`: fixture ở chế độ `ok` tạo `0.25 s × số từ`, `ratios` có `ratio` đúng tỉ lệ đó so với ước lượng (sai số 0.05).
- [ ] **Step 2:** Chạy `npx vitest run packages/voice/test/cache.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại cả `packages/voice`. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): per-shot voice cache`

### Task 6: Lệnh `studio voice`, preview đọc giọng thật

**Files:**
- Modify: `studio/packages/cli/src/main.ts`, `studio/packages/preview/src/server.ts`
- Test: `studio/packages/cli/test/voice.int.test.ts`, `studio/packages/preview/test/audio-routes.int.test.ts`

**Interfaces:**
- Consumes: `openProject`, `loadConfig`, `synthVoices`, `loadVoice`, `startPreview` (Phase 1 Task 7).
- Produces:
  - Chữ ký `startPreview` được mở rộng, tương thích ngược: `startPreview(jobPath: string, opts?: { port?: number; timings?: () => Record<string, WordTiming[]>; audio?: () => Record<string, string>; mix?: () => string | null; watch?: string[] })`. Server gọi lại `timings()` và `audio()` mỗi lần tính state, rồi truyền vào `resolve(job, timings, audio)`.
  - `watch`: các thư mục cần theo dõi thêm (ở đây là `voice/` và thư mục chứa `mix.wav`). Vẫn dùng kiểu watch thư mục cha rồi lọc tên file như Phase 1, debounce 150 ms, đổi thì gửi `state` mới qua SSE.
  - Route `GET /audio/<shot>`: chỉ phục vụ file có trong `audio()` hiện tại, tra theo shot id khớp `/^[a-z0-9-]{1,40}$/`. Mọi trường hợp khác trả 404. Không bao giờ ghép đường dẫn từ URL. Header `content-type: audio/wav`, có hỗ trợ `Range`.
  - Route `GET /mix.wav`: trả file khi `mix()` khác `null`, không thì 404.
  - `/state` có thêm `{ voice: { missing: string[] }, mix: boolean }`. Các `resolved.audio[].file` trong state được thay bằng URL `/audio/<shot>`, không lộ đường dẫn tuyệt đối ra trình duyệt.
  - CLI `voice <project> [--shot id] [--force]`: in tiến độ từng shot (`cached`, `making…`, `made 3.2s`). Shot có `ratio` ngoài khoảng 0.6–1.6 thì in cảnh báo `shot <id>: giọng thật dài gấp <r> lần ước lượng`. `VoiceError` thì in shot lỗi, danh sách shot đã xong và gợi ý `Chạy lại lệnh để tạo tiếp`, rồi exit 1.
  - CLI `preview <project|job.json>`: là project thì truyền `timings`/`audio` từ `loadVoice` và `watch: [voiceDir, dir]`. In thêm số shot còn thiếu giọng.
  - `validate`, `stills` nhận cả thư mục project và dùng mốc từ `loadVoice`.

- [ ] **Step 1:** Viết test:
  - `studio voice creates wavs and prints made`: dùng config tạm trỏ `fake-tts.mjs` qua `STUDIO_CONFIG`. Exit 0, stdout chứa `made`.
  - `studio voice exits 1 and lists finished shots on failure`
  - `studio voice warns on ratio outside 0.6–1.6`
  - `state uses real timings when voice exists`: duration trong `/state` khác duration ước lượng và bằng giá trị tính từ `words.json`.
  - `audio route serves only listed shots`: `/audio/shot-1` trả 200 `audio/wav`. `/audio/..%2F..%2Fstudio.config.json`, `/audio/shot-9` và `/audio/shot-1.wav` đều trả 404.
  - `state never exposes absolute paths`: chuỗi JSON của `/state` không chứa `project.dir`.
  - `new voice file pushes state`: chạy `synthVoices` cho một shot trong lúc preview mở, trong 2 s trang nhận state có `missing` ít đi một.
- [ ] **Step 2:** Chạy `npx vitest run packages/cli/test/voice.int.test.ts packages/preview/test/audio-routes.int.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại, cả test preview của Phase 1. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): voice command and preview with real timings`

### Task 7: Player dùng `AudioContext` làm đồng hồ

**Files:**
- Create: `studio/packages/preview/src/clock.ts`
- Modify: `studio/packages/preview/src/player.ts`, `player.html`, `studio/packages/renderer/src/chrome.ts`
- Test: `studio/packages/preview/test/clock.test.ts`, `studio/packages/preview/test/player-audio.int.test.ts`

**Interfaces:**
- Consumes: `/state`, `/audio/<shot>`, `/mix.wav` (Task 6), `drawFrame` (Phase 1 Task 6).
- Produces:
  - `planPlayback(clips: { at: number; duration: number }[], from: number): { index: number; delay: number; offset: number; length: number }[]`. Hàm thuần. Bỏ các clip kết thúc trước hoặc đúng tại `from`. Với các clip còn lại: `delay = max(0, at − from)`, `offset = max(0, from − at)`, `length = duration − offset`.
  - `class AudioClock`:
    - `constructor(ctx: AudioContext)`
    - `setClips(clips: { url: string; at: number }[]): Promise<void>`: fetch rồi `decodeAudioData` từng url, có cache theo url. URL đổi thì decode lại.
    - `setMix(url: string | null): Promise<void>`
    - `setMode(m: 'mix' | 'voice' | 'mute'): void`. `mute` vẫn giữ đồng hồ chạy, chỉ đặt gain về 0.
    - `play(from: number): void`, `pause(): void`, `seek(t: number): void`, `now(): number`, `playing: boolean`
    - `activeSources(): number`, dùng cho test.
  - Đồng hồ: lúc `play(from)` ghi `t0 = ctx.currentTime`, `base = from`. `now() = base + (ctx.currentTime − t0)` khi đang phát, `= base` khi dừng. **Không** dùng `performance.now()` hay timestamp của `requestAnimationFrame` để tính `t`. rAF chỉ dùng để gọi vẽ.
  - `seek` khi đang phát: gọi `stop()` và ngắt mọi `AudioBufferSourceNode` đang chạy hoặc đã lên lịch, xóa danh sách, rồi `play(t)` lại theo `planPlayback`. `seek` khi đang dừng chỉ đổi `base`.
  - Mỗi state mới từ SSE: nếu đang phát thì giữ `now()` hiện tại, nạp clip mới, rồi `seek(now())` để lên lịch lại theo mốc mới.
  - Một `AudioContext` duy nhất cho cả trang, tạo lúc người dùng bấm play lần đầu (yêu cầu autoplay của trình duyệt). Trước lần bấm đó player chỉ hiện hình tĩnh.
  - Player có nhóm nút **Tiếng**: `Bản mix` (tắt khi `state.mix === false`), `Chỉ giọng` (mặc định), `Tắt tiếng`. Chế độ `mix` phát một buffer `mix.wav` từ 0. Chế độ `voice` phát các wav theo shot. Shot thiếu giọng được ghi chú trên danh sách warning: `Shot <id>: chưa có giọng, đang dùng mốc ước lượng`.
  - `launchChrome(opts?: { autoplay?: boolean })`: khi `autoplay` là true thì thêm `--autoplay-policy=no-user-gesture-required`. Mặc định giữ hành vi Phase 1.
  - Trang gắn `window.__studio = { clock }` để test đọc.

- [ ] **Step 1:** Viết test thuần:
  - `planPlayback from 0 schedules all clips with their delays`: clip `[{at:0,duration:2},{at:2.5,duration:1}]`, from 0, ra `delay` `[0, 2.5]`, `offset` `[0, 0]`.
  - `planPlayback mid-clip starts with offset`: from 1.2, ra `[{index:0, delay:0, offset:1.2, length:0.8}, {index:1, delay:1.3, offset:0, length:1}]`.
  - `planPlayback skips finished clips`: from 2.0 bỏ clip 0.
  - `planPlayback past the end is empty`
- [ ] **Step 2:** Viết test tích hợp (`launchChrome({ autoplay: true })`, project có 3 shot giọng từ `fake-tts.mjs`):
  - `clock drives frame time`: play, chờ 1 s, `clock.now()` nằm trong `1.0 ± 0.15`, và `t` mà player truyền cho `drawFrame` lần gần nhất lệch với `clock.now()` không quá 1/30 s.
  - `seek while playing does not stack audio`: play, sau 0.5 s seek tới 3.0, rồi seek tới 1.0. `activeSources()` không lớn hơn số clip còn lại sau mốc 1.0. `clock.now()` nằm trong `1.0 ± 0.1` ngay sau seek.
  - `mute keeps clock running`: chế độ `mute`, sau 0.5 s `now()` tăng ≈ 0.5.
  - `mix button disabled without mix.wav`
  - `state update while playing reschedules`: đổi narration của shot 3 trong lúc phát ở shot 1. Không có lỗi trong console, `now()` không nhảy lùi.
- [ ] **Step 3:** Chạy `npx vitest run packages/preview/test/clock.test.ts packages/preview/test/player-audio.int.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Cài đặt.
- [ ] **Step 5:** Chạy lại cùng test preview của Phase 1. Expected: PASS. Mở `studio preview examples/vi-moon` với giọng thật, nghe và tua thử bằng tai, kiểm tra chữ caption chạy theo lời.
- [ ] **Step 6:** Commit (khi được phép): `feat(studio): AudioContext clock in player`

### Task 8: Nhạc procedural, SFX tổng hợp và ducking (port `mix.cjs`)

**Files:**
- Create: `studio/packages/audio/src/pcm.ts`, `score.ts`, `sfx.ts`, `duck.ts`, `index.ts`
- Test: `studio/packages/audio/test/dsp.test.ts`

**Interfaces:**
- Produces:
  - `pcm.ts`: `SR = 48000`. `type Stereo = { n: number; L: Float32Array; R: Float32Array }`. `loadAudio(file: string): Stereo`, giải mã qua ffmpeg ra s16le 48 kHz stereo giống `load()` trong `mix.cjs`. `encodeWav16(s: Stereo): Buffer`, header 44 byte như `mix.cjs`, mẫu kẹp trong ±32767. `silence(seconds: number): Stereo`.
  - `score.ts`: `score(o: { duration: number; bpm: number; beats: number[]; impact: number | null; resolve: number }): Stereo`. Port nguyên `score()` trong `mix.cjs`: cùng bảng hợp âm, cùng các hệ số. `impact = null` nghĩa là không có đoạn trống (drum), và hệ số bước nhịp là 2 cho tới `resolve`.
  - `sfx.ts`:
    - `type SfxName = 'pop' | 'boom' | 'whoosh' | 'riser' | 'beam' | 'crack'`
    - `synthSfx(name: string, seconds: number): Stereo`. Port nguyên `synth()`, kể cả seed `47` và pan của `whoosh`. Tên khác 6 tên trên thì ném `Supply sfx/<name>.wav`.
    - `SFX_DEFAULTS: Record<SfxName, { trim: [number, number]; gainDb: number; fadeIn: number; fadeOut: number }>`, lấy từ `production.json`: `pop [0,0.27] −5 0.005 0.04`, `whoosh [0,2.4] −7.5 0.12 0.4`, `riser [0,4.43] −7 0.45 0.08`, `boom [0,3.2] −2.5 0.01 0.6`, `beam [0,3.8] −9.5 0.35 0.7`, `crack [0,3.8] −6.5 0.01 0.7`.
    - `FILE_SFX_DEFAULTS = { gainDb: -6, fadeIn: 0.02, fadeOut: 0.12 }`, `trim` là `[0, thời lượng file]` (lấy theo giá trị mặc định của `placeSfx`).
    - `placeSfx(dst: Stereo, src: Stereo, at: number, o: { trim: [number, number]; gainDb: number; fadeIn: number; fadeOut: number }): void`. Port nguyên `placeSfx`, cộng vào `dst`.
  - `duck.ts`: `duckEnvelope(voice: Stereo): Float32Array`. Port vòng ducking của `mix.cjs`: look-ahead 0.05 s, attack `0.004`, release `0.00025`, `speech = min(1, env·9)`, trả `duck = 1 − 0.46·speech` theo từng mẫu.

- [ ] **Step 1:** Viết test:
  - `encodeWav16 round-trips through ffprobe`: 0.5 s, ffprobe cho 48000 Hz, 2 kênh, 24000 mẫu.
  - `score is deterministic and has the right length`: hai lần gọi cùng tham số cho mảng giống hệt, `n === Math.round(duration·48000)`, RMS > 0.
  - `score matches mix.cjs`: dùng `production.json` (duration 49, beats, impact 18.3, resolve 40, bpm 112). So 1000 mẫu tại các vị trí 1 s, 20 s, 41 s với giá trị tính từ công thức gốc, sai lệch < 1e-6. Lấy giá trị gốc bằng cách nạp `score` từ một bản copy rút gọn của `mix.cjs` trong `test/fixtures/` (chỉ phần hàm `score` và `synth`, giữ comment ghi nguồn).
  - `synthSfx matches mix.cjs for all six names`: cùng cách so như trên.
  - `synthSfx unknown name asks for a file`: `synthSfx('ding', 1)` ném `Supply sfx/ding.wav`.
  - `placeSfx applies gain and fades`: nguồn là hằng số 1.0 dài 1 s, gain 0 dB, `fadeIn 0.1`. Mẫu ở 0.05 s ≈ 0.5, mẫu ở 0.5 s ≈ 1.0.
  - `duckEnvelope dips about 0.54 under sustained speech and recovers`: giọng là sine 0.3 biên độ từ 1 s tới 3 s. Ở 2.5 s `duck` nằm trong `0.54 ± 0.03`. Ở 5.5 s `duck > 0.95`. Ở 0.96 s (trước giọng, trong look-ahead) `duck < 1`.
- [ ] **Step 2:** Chạy `npx vitest run packages/audio/test/dsp.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt, giữ comment gốc của `mix.cjs` và thêm dòng ghi nguồn ở đầu mỗi file.
- [ ] **Step 4:** Chạy lại. Expected: PASS.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): procedural score, synth sfx and ducking from kutzergast`

### Task 9: `studio mix`, kiểm tra mix cũ và `studio render <project>` có tiếng

**Files:**
- Create: `studio/packages/audio/src/mix.ts`, `stale.ts`
- Modify: `studio/packages/cli/src/main.ts`
- Test: `studio/packages/audio/test/mix.int.test.ts`, `studio/packages/cli/test/mix-render.int.test.ts`

**Interfaces:**
- Consumes: `Resolved` (Phase 1 Task 3), `Project`, `loadVoice`, các hàm của Task 8, `render(resolved, { audio })` (Phase 1 Task 8–9).
- Produces:
  - `markersFor(resolved: Resolved): { beats: number[]; impact: number | null; resolve: number; swell: number }`. `beats` là `start` của các shot. `impact` là `at` của `sfx` tên `boom` đầu tiên, không có thì `null`. `resolve` là `start` của shot cuối nếu có từ 2 shot trở lên, không thì bằng `duration`. `swell = max(resolve, duration − 3.2)`. Các mốc này thay cho `impact`, `resolve`, `swell` mà `production.json` ghi tay.
  - `mixProject(project: Project, resolved: Resolved): Promise<{ out: string; voiceRmsDb: number | null; musicRmsDb: number | null; musicGain: number; warnings: string[] }>`. Các bước theo đúng `mix.cjs`:
    1. `N = round(duration·SR)`. Đặt từng wav ở `resolved.audio[i].at` vào track giọng. Wav lệch ra ngoài `N` thì ném `Narration runs past picture`.
    2. Nhạc. `music.mode = 'procedural'` dùng `score({ duration, bpm: music.bpm ?? 100, ...markersFor })`. `'file'` dùng `loadAudio(<project.dir>/<music.file>)`, bắt đầu từ 0, ngắn hơn `duration` thì ném `Music ends early`. `'none'` thì không có nhạc. Fade in 0.6 s, fade out 1.6 s.
    3. SFX. Với mỗi `resolved.sfx`: có `<sfxDir>/<name>.wav` thì dùng file đó với `FILE_SFX_DEFAULTS`, không thì `synthSfx(name, SFX_DEFAULTS[name].trim[1])` với `SFX_DEFAULTS[name]`. `at` ngoài `[0, duration)` thì bỏ qua và thêm warning.
    4. `musicGain = (voiceRms / musicRms)·10^(−10.6/20)`, đo như `mix.cjs` (bỏ 3 s cuối, ngưỡng giọng 0.015). Không có giọng thì `musicGain` đưa RMS nhạc về −20 dBFS.
    5. Trộn từng mẫu: `mg = musicGain·duck·finaleSwell·preBoomDip`, với `finaleSwell = 1 + 0.45·min(1, (t − swell)/1.2)` khi `t > swell`, `preBoomDip = 0.25` khi `impact − 0.16 < t < impact − 0.02`. `out = tanh((voice + music·mg + sfx·0.95)·1.08)·0.94`.
    6. Ghi qua ffmpeg với `loudnorm=I=-14.5:TP=-1.5:LRA=14 -ar 48000 -ac 2` ra `.tmp-mix-<pid>.wav`, kiểm thời lượng bằng ffprobe (lệch ≤ 0.05 s so với `duration`), rồi rename thành `mix.wav`.
    - Không có giọng, không có nhạc và không có SFX thì ném `Nothing to mix`.
  - `mixStatus(project: Project, resolved: Resolved): { ok: true } | { ok: false; reason: 'missing' | 'stale' | 'length'; detail: string }`. `stale` khi có file nào mới hơn `mix.wav` (so `mtimeMs`) trong số: `timeline.json`, các wav đang dùng trong `resolved.audio`, file nhạc, các file `sfx/*.wav` được dùng. `detail` ghi tên file đó. `length` khi thời lượng `mix.wav` lệch `resolved.duration` quá 0.05 s. Cách kiểm này port từ `render.cjs`.
  - CLI `mix <project>`: resolve bằng `loadVoice`. Shot nào còn `missing` thì dừng, exit 1, in `Voice missing for shots: <ids>. Run: studio voice <project>`. Thành công thì in `voiceRmsDb`, `musicRmsDb`, `musicGain` giống dòng log của `mix.cjs`.
  - CLI `render <project> [--proof] [--no-audio] ...`:
    - Final: cần `mixStatus` ok. Không ok thì exit 1, in `Mix is missing. Run: studio mix <project>`, `Mix is stale (<file> is newer). Run: studio mix <project>` hoặc `Mix length does not match picture. Run: studio mix <project>`. `--no-audio` bỏ qua kiểm tra và render câm.
    - Proof: dùng `mix.wav` nếu `mixStatus` ok. Không ok thì render câm và in cảnh báo lý do.
    - Truyền `audio: project.mixPath` vào `render()` của Phase 1.
    - Gọi với file job như Phase 1 thì giữ nguyên hành vi cũ (câm).

- [ ] **Step 1:** Viết test:
  - `markersFor derives beats, impact, resolve, swell`: 3 shot bắt đầu ở 0, 4, 9, duration 15, có `boom` ở 6.2. Kết quả `{beats:[0,4,9], impact:6.2, resolve:9, swell:11.8}`.
  - `markersFor without boom has null impact`
  - `mixProject writes 48 kHz stereo mix of the picture length`: ffprobe thời lượng lệch ≤ 0.05 s so với `resolved.duration`.
  - `mixProject loudness is about -14.5 LUFS`: `ffmpeg -af ebur128` trên `mix.wav` cho `I` trong `−14.5 ± 1.0`.
  - `music ducks under voice`: nhạc procedural, giọng chỉ ở shot 2. RMS của bản mix trừ giọng (mix lại với `voice` câm và cùng `duck`) trong shot 2 thấp hơn shot 1 ít nhất 4 dB. Test gọi hàm nội bộ `mixBuffers` (export cho test) trước bước loudnorm.
  - `uses sfx file when present`: đặt `sfx/ding.wav`, timeline có `ding` ở `at 0.5`. Không lỗi, có năng lượng quanh vị trí đó.
  - `unknown sfx without file fails with hint`: message `Supply sfx/ding.wav`.
  - `music file shorter than picture fails`: message `Music ends early`.
  - `mixStatus is stale after timeline edit`: chạm `timeline.json` sau khi mix, `reason === 'stale'`, `detail` chứa `timeline.json`.
  - `mixStatus is stale after a voice is remade`
  - `studio mix refuses when voices are missing`: exit 1, in `Voice missing for shots`.
  - `studio render final requires fresh mix`: chưa mix thì exit 1 và in `Mix is missing`. Chạy `mix` rồi `render --workers 2` thì ra mp4 có stream aac, thời lượng audio lệch video ≤ 0.05 s.
  - `studio render --proof falls back to silent with warning when mix is stale`
- [ ] **Step 2:** Chạy `npx vitest run packages/audio packages/cli/test/mix-render.int.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại, rồi chạy toàn bộ `npm test`. Expected: PASS.
- [ ] **Step 5:** Làm trọn một lượt với giọng clone thật trên `examples/vi-moon`: `studio voice`, `studio preview` (nghe chế độ `Chỉ giọng`), `studio mix`, nghe chế độ `Bản mix`, `studio render`. Ghi thời gian từng bước vào `spike-notes.md`.
- [ ] **Step 6:** Cập nhật `README.md` và `AGENTS.md`: lệnh `voice`, `mix`, cách chép `studio.config.example.json`, lưu ý về dữ liệu giọng không được commit.
- [ ] **Step 7:** Commit (khi được phép): `feat(studio): mix and render with soundtrack`

### Task 10 (Phase 2b, tùy chọn): Align mốc từ bằng whisper.cpp

Chỉ làm khi mốc kéo giãn ở Task 4 lệch rõ khi nghe (caption hoặc cue chạy trước/sau lời quá khoảng 0.2 s). Studio vẫn chạy đủ khi không có whisper.cpp.

**Files:**
- Create: `studio/packages/voice/src/align.ts`
- Modify: `studio/packages/voice/src/cache.ts`, `studio/packages/cli/src/main.ts`
- Test: `studio/packages/voice/test/align.test.ts`

**Interfaces:**
- Consumes: `StudioConfig.align.whisper` (Task 1), `WordsFile`, `synthVoices` (Task 5), `words()` (Phase 1).
- Produces:
  - `type AsrToken = { text: string; s: number; e: number }`
  - `parseWhisperJson(json: unknown): AsrToken[]`. Đọc file JSON đầy đủ (có mốc theo token) của whisper.cpp. Đổi đơn vị theo kết quả spike ở Step 0. Gộp token con (không bắt đầu bằng khoảng trắng) vào token trước.
  - `matchTokens(asr: AsrToken[], words: string[], minMatch = 0.7): WordTiming[] | null`. Hàm thuần. So khớp chuỗi bằng quy hoạch động (khoảng cách sửa ở cấp từ) sau khi chuẩn hóa: NFC, chữ thường, bỏ dấu câu, **giữ dấu thanh tiếng Việt**. Tỉ lệ từ khớp dưới `minMatch` thì trả `null`. Từ không khớp được nội suy tuyến tính giữa hai từ khớp gần nhất. Kết quả có đúng `words.length` phần tử, đơn điệu không giảm.
  - `alignWords(wav: string, words: string[], cfg: { bin: string; model: string; minMatch?: number }): Promise<WordTiming[] | null>`. Đổi wav sang 16 kHz mono vào thư mục tạm, chạy whisper.cpp với `-l vi`, đọc JSON, gọi `matchTokens`. Binary hoặc model không tồn tại, exit khác 0, hoặc quá 120 s thì trả `null` và ghi lý do qua callback `onWarn`.
  - Trong `synthVoices`: khi `cfg.align.whisper` có mặt, sau `normalizeVoice` thử `alignWords`. Có kết quả thì ghi `source: 'whisper'`, không thì dùng `fitWords` như cũ, `source: 'estimate'`. Align không làm đổi `voiceKey`.
  - CLI `voice <project> --realign`: chạy lại align cho mọi wav đang có, không gọi TTS, chỉ ghi lại `words.json`.

- [ ] **Step 0 (spike):** Cài whisper.cpp trên máy (Metal), tải một model đa ngôn ngữ (ví dụ `ggml-large-v3-turbo`). Chạy `whisper-cli --help`, ghi cờ chính xác để: chọn ngôn ngữ, xuất JSON đầy đủ có mốc token, đặt tên file ra. Chạy thử trên một wav giọng clone, ghi lại cấu trúc JSON (tên trường mốc thời gian và đơn vị) và thời gian chạy vào `spike-notes.md`. Không viết cờ theo trí nhớ.
- [ ] **Step 1:** Viết test thuần (dùng JSON mẫu rút từ spike, lưu ở `test/fixtures/whisper-sample.json`, không chứa giọng):
  - `parseWhisperJson merges subword tokens`
  - `matchTokens maps exact transcript one to one`
  - `matchTokens tolerates one misheard word`: 8 từ, ASR nghe sai một từ, vẫn trả 8 mốc, từ sai được nội suy nằm giữa hai từ kề.
  - `matchTokens keeps Vietnamese tones distinct`: `"ma"` không khớp `"mà"`.
  - `matchTokens returns null below minMatch`
  - `alignWords returns null when binary is missing`
  - `synthVoices falls back to estimate when align fails`: config trỏ `bin` tới đường dẫn không tồn tại, `words.json` có `source: 'estimate'`, không ném lỗi.
- [ ] **Step 2:** Chạy `npx vitest run packages/voice/test/align.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Nếu máy có whisper.cpp: chạy `studio voice examples/vi-moon --realign`, mở preview, nghe và so caption với bản ước lượng.
- [ ] **Step 5:** Commit (khi được phép): `feat(studio): optional whisper.cpp word alignment`

---

## Hoàn thành Phase 2 khi

- `npm test` pass toàn bộ trên host, kể cả test của Phase 1.
- `studio voice examples/vi-moon` tạo giọng clone cho mọi shot. Chạy lại lần hai không gọi TTS lần nào. Sửa một câu thì chỉ shot đó được tạo lại.
- `studio preview examples/vi-moon` phát giọng khớp hình. Tua giữa lúc phát không bị chồng tiếng. Ba chế độ `Bản mix`, `Chỉ giọng`, `Tắt tiếng` đều chạy.
- `studio mix` ra `mix.wav` khoảng −14.5 LUFS, nhạc nhỏ xuống dưới lời đọc.
- `studio render examples/vi-moon` ra MP4 có tiếng. Sửa `timeline.json` mà chưa mix lại thì render final báo mix cũ.
- `git status` không có wav, `words.json`, `mix.wav` hay `studio.config.json` nào.
