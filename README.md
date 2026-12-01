# React + Vite

## AI cho chatbot Phúc Ngôn

API tra cứu FAQ ưu tiên các câu trả lời đã công bố. Nếu tra cứu chưa khớp, Vercel AI Gateway gọi Gemini 2.5 Flash Lite để chọn một mục từ danh sách có sẵn. Nếu mô hình không chọn được, trả lỗi hoặc quá thời gian chờ, chatbot gửi đường dẫn Zalo.

Trên Vercel, backend dùng token OIDC của lần gọi hàm. Có thể đặt `AI_GATEWAY_API_KEY` phía server nếu muốn xác thực bằng API key. Khi chạy local, có thể dùng API key hoặc `VERCEL_OIDC_TOKEN` do Vercel CLI cấp. Giữ thông tin xác thực ở backend, ngoài mã nguồn và các biến `VITE_*`. Khi chưa có thông tin xác thực, luồng tra cứu FAQ vẫn hoạt động.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
