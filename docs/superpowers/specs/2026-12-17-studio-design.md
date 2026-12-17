# Studio sản xuất video: thiết kế và lộ trình

Ngày: 2026-12-17 (sửa lần 2). Trạng thái: bản nháp, chờ người dùng duyệt.

## 1. Mục tiêu

Xây một studio chạy local để làm video giải thích khoa học **tiếng Việt**, dùng giọng đọc clone từ chính giọng của người dùng.

Studio nằm trong thư mục `studio/` của bản fork `claude-animation-skills`. Skill kutzergast được gộp vào `skills/kutzergast/`. Các skill gốc trong `skills/` giữ nguyên để vẫn kéo cập nhật từ upstream được.

Quy trình làm việc:

```
kịch bản → demo (chưa có giọng) → chỉnh sửa → tạo giọng theo kịch bản → xem trước có giọng → chỉnh sửa → render MP4 (bước cuối)
```

Mọi thứ trước bước cuối đều là **bản xem trước HTML chạy trực tiếp, sửa được**. Chỉ khi người dùng bấm render mới tốn thời gian xuất video.

## 2. Quyết định đã chốt

| # | Quyết định | Hệ quả |
|---|---|---|
| Q1 | Repo này chạy thẳng trên host, không dùng Docker, để render nhanh nhất | Dùng Chrome và ffmpeg có sẵn trên máy. Studio gọi thẳng `claude` và `codex` trên host, không phải lo chuyển token vào container |
| Q2 | kutzergast là skill của người dùng, license MIT | Được port code: helper vẽ, renderer, mix, player |
| Q3 | Giọng đọc do một model TTS local clone giọng người dùng tạo ra | Adapter giọng là loại `command` hoặc `http` tổng quát. Tạo giọng theo từng shot, có cache |
| Q4 | Model LLM: Claude Code, Codex, hoặc llama.cpp CUDA trên máy khác (không vision) | Chọn model theo từng bước, có chuỗi dự phòng |

## 3. Nguyên tắc thiết kế

1. **LLM chỉ sinh JSON, không sinh code dựng hình.** Khi làm video hằng ngày, model chỉ xuất ra một file timeline JSON. Phần dựng hình do runtime cố định đảm nhận.
2. **LLM không bao giờ ghi số giây tuyệt đối.** Shot và hiệu ứng bám vào *chỉ số từ* trong lời đọc của shot, hoặc *tỉ lệ 0..1* của shot. Resolver đổi các mốc đó thành giây: lúc chưa có giọng thì dùng mốc ước lượng, lúc có giọng rồi thì dùng mốc thật.
3. **Một runtime dùng cho cả xem trước lẫn render.** Player trong trình duyệt và renderer MP4 chạy chung một bundle, nên hình xem trước giống hệt từng frame của video xuất ra. Riêng xem trước thời gian thực có thể bỏ qua vài frame.
4. **Mỗi bước lưu ra đĩa, sửa ở đâu chỉ chạy lại chỗ đó.** Sửa một câu thoại thì chỉ tạo lại giọng của shot đó. Sửa layer thì không phải tạo lại giọng. Hết quota LLM thì đổi model và chạy lại đúng bước hỏng.
5. **Đầu ra của model luôn được validate** bằng schema và QA bố cục. Nếu sai, lỗi kèm đường dẫn được gửi ngược cho model sửa, tối đa 3 lần.
6. **Aspect là đầu vào của bước storyboard.** Tọa độ chuẩn hóa 0..1 và vùng an toàn theo từng aspect giúp đổi aspect *không vỡ*, nhưng chưa chắc *đẹp*. Đổi aspect thì chạy lại storyboard, còn QA báo những chỗ tràn.
7. **Kiểm tra bố cục tất định thay cho vision.** Mỗi component khai báo hộp bao, QA kiểm tra chữ tràn khỏi vùng an toàn hoặc chồng nhau. Người dùng duyệt bằng mắt trên player.

## 4. Hai loại job (cả hai có trong v1)

- **`kind: "timeline"`**: video nhiều shot, dùng engine Canvas 2D, có giọng đọc, đổi được aspect. Đây là phần lõi.
- **`kind: "template"`**: bọc các template GSAP/HyperFrames có sẵn (`graph`, `kurzgesagt`, `minimalistic-graphics`, `map-route`). Ra reel khoảng 4 giây, khung dọc. Template chạy engine khác nên không trộn vào timeline được. Xem trước bằng still, vì render đã nhanh (khoảng 10 giây).

## 5. Hợp đồng dữ liệu

### 5.1 Timeline job (LLM sinh ra, người dùng sửa)

```jsonc
{
  "version": 1,
  "kind": "timeline",
  "meta": { "title": "Mặt Trăng xa dần", "lang": "vi", "aspect": "16:9", "fps": 30, "targetSeconds": 60 },
  "style": "nebula",
  "voice": { "preset": "giong-toi" },          // tên preset trong studio.config.json
  "music": { "mode": "procedural", "bpm": 100 },
  "shots": [
    {
      "id": "mo-dau",
      "narration": "Mỗi năm Mặt Trăng rời xa Trái Đất thêm gần bốn centimet.",
      "camera": { "move": "push-in", "amount": 0.12 },
      "transition": "fade",
      "captions": "auto",
      "layers": [
        { "component": "background", "params": { "stars": 120 } },
        { "component": "planet", "params": { "x": 0.35, "y": 0.5, "r": 0.18, "color": "#3f7fd6", "label": "Trái Đất" },
          "depth": 0.2, "enter": { "anim": "pop", "cue": { "word": 3 } } }
      ],
      "sfx": [ { "name": "whoosh", "cue": { "at": 0 } } ]
    }
  ]
}
```

- `cue` chỉ có một trong hai dạng: `{ "word": n }` (chỉ số từ, tính từ 0, trong `narration` của shot) hoặc `{ "at": f }` (f trong khoảng 0..1 của shot).
- Tọa độ `x`, `y`, `r` là số chuẩn hóa 0..1. Mọi chuỗi được chuẩn hóa NFC.

### 5.2 Template job

```json
{ "version": 1, "kind": "template", "template": "graph", "meta": { "lang": "vi" },
  "spec": { "label": "Người theo dõi", "values": [0, 1200, 5400, 100000], "labels": ["T1","T2","T3","T4"] } }
```

### 5.3 Resolved timeline (resolver sinh ra, runtime dùng)

Mọi mốc thời gian đều là giây tuyệt đối. File gồm `shots[].start/end`, `layers[].enterAt/exitAt`, `captions[]`, `sfx[]`, `duration`, `warnings[]`, và `audio` (đường dẫn các file giọng theo shot, nếu đã có).

### 5.4 Thư mục project

```
projects/<id>/
  brief.json          form ban đầu
  script.json         các câu thoại theo shot, kèm claims[] cần kiểm chứng
  timeline.json       job (người dùng và LLM cùng sửa)
  voice/<shot>-<hash>.wav, <shot>-<hash>.words.json
  resolved.json       luôn được tạo lại từ timeline + voice
  mix.wav             nhạc + SFX + giọng (bước cuối, hoặc khi bấm "nghe thử bản mix")
  out/                still, proof, final.mp4
```

## 6. Pipeline

| Bước | Đầu ra | Ai làm | Chạy lại khi |
|---|---|---|---|
| 1. brief | `brief.json` | người dùng (form) | — |
| 2. kịch bản | `script.json` | LLM, người dùng sửa | sửa brief |
| 3. storyboard | `timeline.json` | LLM, người dùng sửa | sửa kịch bản hoặc đổi aspect |
| 4. **demo** | player, mốc ước lượng, chưa có giọng | runtime | mỗi lần lưu file |
| 5. tạo giọng | `voice/*.wav` theo shot | TTS clone local | shot nào đổi lời thì shot đó |
| 6. **xem trước có giọng** | player, mốc thật, phát giọng | runtime | mỗi lần lưu file |
| 7. mix | `mix.wav` | port `mix.cjs` của kutzergast | trước khi render |
| 8. render | `out/final.mp4` | renderer | người dùng bấm |

Kịch bản (bước 2) và storyboard (bước 3) tách riêng để mỗi prompt nhỏ, vừa sức model local. Trong lúc sửa, người dùng có thể nhờ LLM sửa **một shot**, gửi kèm lỗi QA. Model không phải sinh lại cả video.

## 7. Giọng đọc

```ts
interface VoiceAdapter {
  synth(text: string, outWav: string, preset: VoicePreset): Promise<void>
}
```

Hai loại adapter, cấu hình trong `studio.config.json` (file local, đã gitignore):

```jsonc
{
  "voices": {
    "giong-toi": { "type": "command", "cmd": ["python3", "/path/tts.py", "--text-file", "{textFile}", "--out", "{out}"], "cwd": "/path" },
    "giong-toi-http": { "type": "http", "url": "http://192.168.1.20:7860/tts", "body": { "text": "{text}", "speaker": "kien" } }
  }
}
```

- Mỗi shot được tạo giọng riêng. File đặt tên theo `sha1(text + preset)`, đổi lời mới tạo lại. Sau khi tạo, ffmpeg chuẩn hóa về 48 kHz stereo, `loudnorm I=-17` (lấy từ `voice.cjs` của kutzergast).
- Adapter `file` dùng khi người dùng tự thu âm.
- **Mốc từng từ:** model clone giọng thường không trả mốc theo từ. Mặc định dùng mốc ước lượng theo âm tiết, kéo giãn cho khớp đoạn có tiếng thật của file wav (cắt khoảng lặng đầu và cuối bằng ffmpeg `silencedetect`). Nếu cần chính xác hơn, thêm tùy chọn align bằng whisper.cpp (có hỗ trợ tiếng Việt, chạy Metal) ở Phase 2b.
- Adapter `http` thay `{text}` ở cấp giá trị của JSON body đã parse, không thay chuỗi thô. Nhờ vậy dấu ngoặc kép trong lời thoại không làm hỏng request.
- Giọng clone là dữ liệu sinh trắc của người dùng: không commit file wav, không gửi lên dịch vụ ngoài.

**Đồng hồ của player khi đã có giọng:** player dùng một `AudioContext` làm đồng hồ chính. Mỗi file wav của shot được decode và lên lịch phát tại đúng `start` của shot. `t` của hình đọc từ `ctx.currentTime`, tua thì lên lịch lại. Không dùng đồng hồ `requestAnimationFrame` chạy song song với thẻ `<audio>`, vì hai cái sẽ lệch nhau, và người dùng sẽ canh thời gian sai so với bản render.

Font: các file `kit/fonts/*-latin-*` thiếu dấu tiếng Việt. Runtime mới dùng Be Vietnam Pro (OFL). Template gốc được chèn `@font-face` subset `vietnamese` cùng family. Family nào không có subset thì fallback sang Be Vietnam Pro.

## 8. Model AI và định tuyến

```ts
interface Provider {
  id: 'claude-code' | 'codex' | 'local'
  generate(req: { system: string; prompt: string; jsonSchema: object; timeoutMs: number }): Promise<string>
}
```

- `claude-code` gọi `claude -p` và `codex` gọi `codex exec`, cả hai chạy trên host bằng phiên đăng nhập sẵn có. `local` gọi `POST {local.baseUrl}/v1/chat/completions` của `llama-server`, có `response_format` json_schema.
- Cờ CLI chính xác và mẫu lỗi hết quota lấy từ `--help` và stderr thật lúc spike. Không viết theo trí nhớ.
- Lỗi chia 3 lớp: `QuotaError`, `TransportError`, `InvalidOutput`.
- UI chọn provider cho từng bước. Có thể bật "tự chuyển khi hết quota" theo chuỗi cấu hình được, mặc định `claude-code → codex → local`. Mỗi bước ghi lại provider đã dùng.
- Viết kịch bản hay điền timeline thì provider nào cũng làm được. Viết component mới (code) thì chỉ dùng Claude Code hoặc Codex, làm trực tiếp trong repo theo `AGENTS.md` (Codex, OpenCode) và `CLAUDE.md` (Claude Code), hai file cùng nội dung.

## 9. Hiệu năng render (chạy host)

- Dùng Chrome hệ thống qua `puppeteer-core` (giống kutzergast, đặt `CHROME` nếu không tự tìm được), không tải browser riêng.
- `--workers N`: chia khoảng frame thành N đoạn, mỗi đoạn một trang Chrome và một tiến trình ffmpeg, rồi nối bằng concat demuxer (không encode lại). N mặc định là `max(1, số nhân / 2)`.
- Encoder: bản final dùng `libx264 -crf 15`. Proof dùng `h264_videotoolbox` trên macOS cho nhanh, máy không có thì tự lùi về `libx264 -preset veryfast`.

## 10. Ràng buộc chung

- Node 22.12+, TypeScript, zod 4, vitest. `puppeteer-core` ghim đúng `25.19.0`. Cần có ffmpeg và ffprobe (kèm libx264), Chrome, Python 3.9+ (cho template).
- Ngôn ngữ nội dung là `vi`. Chữ trên hình phải đủ dấu.
- Không tự `git commit` hay `git push` khi chưa được người dùng cho phép.
- Không commit `studio.config.json`, `projects/`, file giọng.

## 11. Lộ trình

| Phase | Nội dung | Kết quả kiểm được |
|---|---|---|
| **1. Lõi + demo** | Khung repo, gộp kutzergast, schema, resolver ước lượng, layout/QA, thư viện vẽ port từ kutzergast, 3 component, runtime, **player xem trước có live reload**, renderer nhiều worker, bọc template + font Việt, CLI | Sửa `timeline.json` thì player cập nhật ngay. Render ra MP4 ở 16:9 và 9:16 |
| **2. Giọng + mix** | Adapter `command`/`http`/`file`, cache theo shot, mốc ước lượng kéo giãn theo wav, player phát giọng, port `mix.cjs` (nhạc procedural, SFX, ducking). 2b: align bằng whisper.cpp | Có giọng clone khớp hình, render MP4 có tiếng |
| **3. LLM** | 3 provider, router + fallback, prompt kịch bản/storyboard/sửa một shot, vòng sửa lỗi, spike quota | Từ brief ra `timeline.json` hợp lệ bằng cả 3 provider |
| **4. Editor UI** | Fastify + React: form brief, sửa kịch bản, danh sách shot, form tham số layer, kéo cue, nút "tạo lại giọng shot này", "nhờ AI sửa shot", nhúng player, nút render | Làm trọn một video từ trình duyệt mà không mở JSON |
| **5. Thư viện component** | Port các cảnh kutzergast (hành tinh, bản đồ coastlines, phòng, nhân vật…) thành component có tham số, thêm biểu đồ và sơ đồ | Danh mục từ 20 component trở lên |

### Spike trước mỗi phase

- Phase 1: render template `graph` trên host bằng `kit/setup.sh` sẵn có. Chạy `puppeteer-core` 25.19.0 với Chrome hệ thống.
- Phase 2: chạy thử model TTS clone của người dùng qua adapter `command`, đo thời gian một câu. Kiểm tra `silencedetect` trên file wav thật.
- Phase 3: cờ headless và structured output của `claude` và `codex`, stderr khi hết quota. Kiểm tra `llama-server` có nhận `response_format` json_schema không.

Phase 1 có plan chi tiết tại `docs/superpowers/plans/2026-12-17-studio-phase1-core-render.md`. Mỗi phase sau có plan riêng.
