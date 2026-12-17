# Hướng dẫn cho agent (Claude Code, Codex, OpenCode)

Repo này là bản fork của `artemnovitckii/claude-animation-skills`. Bên trong có ba phần:

- `skills/`: các skill gốc (giữ nguyên để còn kéo cập nhật từ upstream) và `skills/kutzergast/`, skill riêng của chủ repo (MIT).
- `studio/`: studio làm video giải thích khoa học tiếng Việt, đang được xây dựng.
- `docs/superpowers/`: spec, plan từng phase, ghi chú spike.

## Đọc trước khi làm

1. `docs/superpowers/specs/2026-12-17-studio-design.md`: thiết kế. Đây là nguồn chân lý.
2. `docs/superpowers/README.md`: trạng thái hiện tại và việc làm tiếp theo.
3. Plan của phase đang làm, trong `docs/superpowers/plans/`. Làm từng task theo đúng thứ tự, theo kiểu TDD.

## Quy tắc

- **Chạy thẳng trên host, không dùng Docker.** Chủ repo đã chốt như vậy để render nhanh nhất. Đây là ngoại lệ có chủ đích so với các repo khác.
- Lệnh chuẩn: `cd studio && npm install`, `npm test`, `npm run studio -- <lệnh>`.
- Máy cần có: Node 22.12+, ffmpeg và ffprobe (có libx264), Chrome (hoặc đặt biến `CHROME`), Python 3.9+.
- **Không tự `git commit` hay `git push`** khi chủ repo chưa cho phép rõ ràng. Commit message dạng `feat(studio): ...`, không thêm dòng attribution.
- Không commit `studio.config.json`, `projects/`, `out/`, file giọng (`*.wav` của project). Giọng clone là dữ liệu sinh trắc của chủ repo: không gửi ra dịch vụ ngoài.
- Nội dung video là tiếng Việt. Mọi chuỗi được chuẩn hóa NFC. Chữ trên hình phải đủ dấu.
- LLM chỉ sinh JSON (kịch bản, timeline), không sinh code dựng hình. LLM không bao giờ ghi số giây: `cue` là `{word:n}` hoặc `{at:0..1}`.
- Code port từ `skills/kutzergast/assets/studio/` phải ghi nguồn: `// ported from skills/kutzergast/assets/studio/<file>`.
- Không đổi hành vi các skill gốc, trừ những chỗ plan ghi rõ (`kit/anim.py`, Phase 1 Task 10).

## Thêm component mới

Xem Phase 1 Task 5 và plan Phase 5:
1. Tạo một file trong `studio/packages/components/src/`, dùng `defineComponent`, có `params` (zod), `example`, `draw`, `bounds`.
2. Đăng ký component trong `index.ts`.
3. `example` phải qua test bounds ở cả 16:9, 9:16 và 1:1.
4. `draw` là hàm thuần của `env.t`: không dùng `Math.random`, không dùng `Date`.
5. Xem trong gallery của player rồi mới coi là xong.
